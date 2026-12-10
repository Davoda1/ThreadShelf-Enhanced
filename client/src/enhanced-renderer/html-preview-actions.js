import { parse } from 'acorn';

const events = new Set(['click', 'input', 'change']);
const fields = new Set(['textContent', 'value', 'checked', 'hidden']);
const pairs = new Set(['+', '-', '*', '/', '%', '===', '!==', '>', '<', '>=', '<=']);

function isMethod(node, name) {
  return node?.type === 'MemberExpression' && !node.computed && node.property.name === name;
}

function target(node) {
  if (node?.type === 'ThisExpression') return { here: true };
  if (node?.type !== 'CallExpression' || node.arguments.length !== 1) return null;
  const call = node.callee;
  const id = node.arguments[0];
  if (id.type !== 'Literal' || typeof id.value !== 'string' || id.value.length > 200 ||
      call?.object?.type !== 'Identifier' || call.object.name !== 'document') return null;
  if (isMethod(call, 'getElementById')) return { id: id.value };
  if (isMethod(call, 'querySelector') && /^#[\w-]+$/.test(id.value)) return { id: id.value.slice(1) };
  return null;
}

function field(node) {
  if (!node || node.type !== 'MemberExpression' || node.computed || !fields.has(node.property.name)) return null;
  const ref = target(node.object);
  return ref ? { ref, key: node.property.name } : null;
}

function value(node, depth = 0) {
  if (!node || depth > 8) return null;
  if (node.type === 'Literal' && (typeof node.value === 'boolean' || Number.isFinite(node.value) ||
      (typeof node.value === 'string' && node.value.length <= 1024))) return { literal: node.value };
  const read = field(node);
  if (read) return { read };
  if (node.type === 'CallExpression' && node.callee.type === 'Identifier' &&
      ['Number', 'String'].includes(node.callee.name) && node.arguments.length === 1) {
    const child = value(node.arguments[0], depth + 1);
    return child && { convert: node.callee.name, child };
  }
  if (node.type === 'UnaryExpression' && ['!', '-', '+'].includes(node.operator)) {
    const child = value(node.argument, depth + 1);
    return child && { unary: node.operator, child };
  }
  if (node.type === 'BinaryExpression' && pairs.has(node.operator)) {
    const left = value(node.left, depth + 1);
    const right = value(node.right, depth + 1);
    return left && right && { op: node.operator, left, right };
  }
  return null;
}

function instruction(statement) {
  const node = statement.type === 'ExpressionStatement' && statement.expression;
  if (node?.type === 'AssignmentExpression' && node.operator === '=') {
    const dest = field(node.left);
    const expr = value(node.right);
    return dest && expr && { set: dest, expr };
  }
  if (node?.type === 'CallExpression') {
    const method = node.callee;
    const action = ['toggle', 'add', 'remove'].find(name => isMethod(method, name));
    if (!action || !isMethod(method.object, 'classList') || node.arguments.length !== 1) return null;
    const ref = target(method.object.object);
    const arg = node.arguments[0];
    if (ref && arg.type === 'Literal' && typeof arg.value === 'string' && /^[\w-]{1,64}$/.test(arg.value)) {
      return { classes: ref, action, token: arg.value };
    }
  }
  return null;
}

function program(source) {
  if (typeof source !== 'string' || !source.trim() || source.length > 8192) return null;
  try {
    return parse(source, { ecmaVersion: 2022, sourceType: 'script' }).body;
  } catch {
    return null;
  }
}

function actions(statements) {
  if (!statements?.length || statements.length > 16) return null;
  const result = statements.map(instruction);
  return result.every(Boolean) ? result : null;
}

export function inlineActions(source) {
  return actions(program(source));
}

// Recognize complete scripts consisting of local event registrations. Ignore the
// complete script when any statement or callback would change its meaning.
export function eventRegistrations(source) {
  const body = program(source);
  if (!body?.length || body.length > 16) return [];
  const listeners = [];
  for (const statement of body) {
    const call = statement.type === 'ExpressionStatement' && statement.expression;
    if (call?.type !== 'CallExpression' || !isMethod(call.callee, 'addEventListener') || call.arguments.length !== 2) return [];
    const ref = target(call.callee.object);
    const [event, handler] = call.arguments;
    if (!ref || !('id' in ref) || event.type !== 'Literal' || !events.has(event.value) ||
        !['FunctionExpression', 'ArrowFunctionExpression'].includes(handler.type) || handler.params.length || handler.async || handler.generator) return [];
    const steps = actions(handler.body.type === 'BlockStatement' ? handler.body.body : [{ type: 'ExpressionStatement', expression: handler.body }]);
    if (!steps) return [];
    if (handler.type === 'ArrowFunctionExpression' && JSON.stringify(steps).includes('"here":true')) return [];
    listeners.push({ id: ref.id, event: event.value, steps });
  }
  return listeners;
}

// This trusted function is the entire executable payload of the opaque frame.
// The host emits data-only plans and never includes any archived script source.
export function installPreviewControls(plans) {
  const safeTarget = (ref, origin) => {
    const node = ref.here ? origin : document.getElementById(ref.id);
    if (!(node instanceof window.HTMLElement) || !document.body.contains(node) ||
        ['BODY', 'STYLE', 'SCRIPT'].includes(node.tagName)) return null;
    return node;
  };
  function resolveField(field, origin) {
    const node = safeTarget(field.ref, origin);
    if (!node) return null;
    if (field.key === 'value' && !node.matches('input,select,textarea,output,progress,meter')) return null;
    if (field.key === 'checked' && !node.matches('input[type="checkbox"],input[type="radio"]')) return null;
    return node;
  }
  function evaluate(v, origin) {
    if (Object.hasOwn(v, 'literal')) return v.literal;
    if (v.read) {
      const node = resolveField(v.read, origin);
      if (!node) throw new Error();
      const result = node[v.read.key];
      if (typeof result === 'string' && result.length > 4096) throw new Error();
      return result;
    }
    if (v.convert) {
      const arg = evaluate(v.child, origin);
      return v.convert === 'Number' ? Number(arg) : String(arg);
    }
    if (v.unary) {
      const arg = evaluate(v.child, origin);
      if (v.unary === '!') return !arg;
      return v.unary === '+' ? +arg : -arg;
    }
    const a = evaluate(v.left, origin);
    const b = evaluate(v.right, origin);
    switch (v.op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return a / b;
      case '%': return a % b;
      case '===': return a === b;
      case '!==': return a !== b;
      case '>': return a > b;
      case '<': return a < b;
      case '>=': return a >= b;
      case '<=': return a <= b;
      default: throw new Error();
    }
  }
  for (const plan of plans) {
    const origin = plan.slot === undefined ? document.getElementById(plan.id) :
      document.querySelector('[data-preview-slot="' + plan.slot + '"]');
    if (!origin || !document.body.contains(origin)) continue;
    origin.addEventListener(plan.event, () => {
      try {
        for (const step of plan.steps) {
          if (step.set) {
            const dest = resolveField(step.set, origin);
            if (!dest) return;
            const result = evaluate(step.expr, origin);
            if (typeof result === 'number' && !Number.isFinite(result) || typeof result === 'string' && result.length > 8192) return;
            dest[step.set.key] = result;
          } else {
            const dest = safeTarget(step.classes, origin);
            dest?.classList[step.action](step.token);
          }
        }
      } catch { /* Missing or incompatible local widget data leaves the remaining controls intact. */ }
    });
  }
}
