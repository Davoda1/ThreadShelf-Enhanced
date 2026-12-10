function element(doc, tag, className, text) {
  const node=doc.createElement(tag);
  if (className) node.className=className;
  if (text !== undefined) node.textContent=String(text);
  return node;
}
function button(doc, label, action) {
  const node=element(doc,'button','',label);
  node.type='button';
  node.dataset.formAction=action;
  return node;
}
function copyFooter(doc, model, count) {
  const footer=element(doc,'footer','');
  if (count) footer.append(count);
  footer.append(button(doc,model.copyLabel,'copy'));
  const feedback=element(doc,'small','rich-form-copy-status');
  feedback.setAttribute('role','status');
  footer.append(feedback);
  return footer;
}
function renderChecklist(card, model) {
  const doc=card.ownerDocument;
  const header=element(doc,'header');
  header.append(element(doc,'strong','',model.title));
  const withProgress = model.presentation === 'progress';
  const count=element(doc,'output','rich-checklist-count');
  count.setAttribute('aria-live','polite');
  const suffix = withProgress ? ' / '+model.rows.length : ' '+model.of+' '+model.rows.length+' '+model.completed;
  count.append(element(doc,'span','rich-form-count',model.checked.length),doc.createTextNode(suffix));
  if (withProgress) {
    card.classList.add('rich-progress-checklist');
    header.append(count);
    const progress = element(doc,'progress','rich-checklist-progress');
    progress.setAttribute('aria-label',model.title);
    progress.max = model.rows.length;
    progress.value = model.checked.length;
    card.append(header,progress);
  } else {
    header.append(element(doc,'small','',model.subtitle));
    card.append(header);
  }
  const list=element(doc,'div','rich-checklist-rows');
  for (const [index,row] of model.rows.entries()) {
    const label=element(doc,'label','rich-checklist-row'), check=element(doc,'input');
    check.type='checkbox'; check.toggleAttribute('checked',model.checked.includes(index));
    const heading=element(doc,'span','rich-checklist-line');
    heading.append(element(doc,'strong','rich-form-name',row.title));
    if (withProgress) {
      check.setAttribute('aria-label',row.title);
      check.setAttribute('aria-description',row.detail);
    } else {
      heading.append(element(doc,'small','',row.priority));
    }
    label.append(check,heading,element(doc,'small','rich-form-detail',row.detail)); list.append(label);
  }
  card.append(list);
  if (!withProgress) card.append(copyFooter(doc,model,count));
}
function renderScorecard(card, model, t) {
  const doc=card.ownerDocument;
  card.dataset.copyHeading=model.copyTitle;
  const header=element(doc,'header');
  header.append(element(doc,'strong','',model.title),button(doc,model.resetLabel,'reset'));
  const wrap=element(doc,'div','rich-form-table-wrap'), table=element(doc,'table');
  table.setAttribute('aria-label',model.title);
  const thead=table.createTHead(), labels=thead.insertRow();
  [model.criterion,...model.names].forEach(name=>{
    const th=element(doc,'th','',name); th.scope='col'; labels.append(th);
  });
  const body=table.createTBody();
  for (const [i,item] of model.rows.entries()) {
    const tr=body.insertRow();
    tr.dataset.maximum=String(item.weight);
    const label=element(doc,'th'); label.scope='row';
    label.append(element(doc,'span','rich-form-name',item.name),doc.createTextNode(' ('+item.weight+')'),element(doc,'small','rich-form-detail',item.detail));
    tr.append(label);
    model.scores[i].forEach((value,col)=>{
      const controls=element(doc,'div','rich-score-adjust');
      const minus=button(doc,'−','subtract'), plus=button(doc,'+','add'), score=element(doc,'output','rich-form-score',value);
      const targetName=model.names[col]+' · '+item.name;
      minus.setAttribute('aria-label',t('Decrease score')+' · '+targetName);
      plus.setAttribute('aria-label',t('Increase score')+' · '+targetName);
      score.setAttribute('aria-label',targetName);
      minus.disabled=value===0; plus.disabled=value===item.weight;
      controls.append(minus,score,plus); tr.insertCell().append(controls);
    });
  }
  wrap.append(table);
  const summaries=element(doc,'div','rich-score-summaries');
  for (const [col,label] of model.captions.entries()) {
    const total=model.scores.reduce((sum,row)=>sum+row[col],0);
    const group=element(doc,'div','rich-score-summary'), output=element(doc,'output','rich-form-total',total+' / 100');
    output.setAttribute('aria-label',label); output.setAttribute('aria-live','polite');
    const progress=element(doc,'progress'); progress.max=100; progress.value=total;
    progress.setAttribute('aria-label',label);
    group.append(element(doc,'small','',label),output,progress); summaries.append(group);
  }
  card.append(header,wrap,summaries,copyFooter(doc,model));
}
export function renderArchivedForm(node,{document,t}) {
  const model=node.model, card=element(document,'section','rich-form rich-'+model.form);
  card.setAttribute('aria-label',model.title);
  if (model.form==='checklist') renderChecklist(card,model);
  else renderScorecard(card,model,t);
  return card;
}

function updateScore(controls,value,maximum) {
  controls.querySelector('output').textContent=String(value);
  controls.querySelector('[data-form-action="subtract"]').disabled=value<=0;
  controls.querySelector('[data-form-action="add"]').disabled=value>=maximum;
}
function totals(card) {
  const result=[0,0];
  for (const row of card.querySelectorAll('tbody tr')) {
    row.querySelectorAll('.rich-form-score').forEach((out,i)=>{ result[i]+=Number(out.textContent); });
  }
  return result;
}
function refreshTotals(card) {
  const result=totals(card);
  card.querySelectorAll('.rich-score-summary').forEach((group,i)=>{
    const output=group.querySelector('output'), text=result[i]+' / 100';
    if (output.textContent!==text) output.textContent=text;
    group.querySelector('progress').value=result[i];
  });
}
function copiedFormText(card) {
  const text=(root,selector)=>root.querySelector(selector).textContent;
  if (card.classList.contains('rich-checklist')) {
    return Array.from(card.querySelectorAll('.rich-checklist-row'),row=>
      (row.querySelector('input').checked?'[x] ':'[ ] ')+text(row,'.rich-form-name')+': '+text(row,'.rich-form-detail')).join('\n');
  }
  const [,left,right]=[...card.querySelectorAll('thead th')].map(cell=>cell.textContent);
  const result=totals(card), lines=[card.dataset.copyHeading,''];
  for (const row of card.querySelectorAll('tbody tr')) {
    const [a,b]=row.querySelectorAll('.rich-form-score');
    lines.push(text(row,'.rich-form-name')+' (max '+row.dataset.maximum+'): '+left+' '+a.textContent+', '+right+' '+b.textContent);
  }
  lines.push('', 'TOTAL: '+left+' '+result[0]+'/100 | '+right+' '+result[1]+'/100');
  return lines.join('\n');
}
export function mountArchivedFormInteractions(root, {copyText, t}) {
  function change(event) {
    const box=event.target.closest?.('.rich-checklist-row input[type="checkbox"]');
    const card=box?.closest('.rich-form.rich-checklist');
    if (!card || !root.contains(card)) return;
    const selected = card.querySelectorAll('.rich-checklist-row input:checked').length;
    card.querySelector('.rich-form-count').textContent=String(selected);
    const progress = card.querySelector('.rich-checklist-progress');
    if (progress) progress.value=selected;
  }
  async function click(event) {
    const trigger=event.target.closest?.('button[data-form-action]');
    const card=trigger?.closest('.rich-form');
    if (!card || !root.contains(card) || trigger.disabled) return;
    const action=trigger.dataset.formAction;
    if (action==='copy') {
      const status=card.querySelector('.rich-form-copy-status');
      try { await copyText(copiedFormText(card)); status.textContent=t('Copied'); }
      catch { status.textContent=t('Failed'); }
      return;
    }
    if (action==='reset') {
      for (const row of card.querySelectorAll('tbody tr')) {
        for (const controls of row.querySelectorAll('.rich-score-adjust')) updateScore(controls,0,Number(row.dataset.maximum));
      }
    } else if (action==='subtract' || action==='add') {
      const controls=trigger.closest('.rich-score-adjust');
      if (!controls) return;
      const maximum=Number(controls.closest('tr').dataset.maximum);
      const value=Number(controls.querySelector('output').textContent)+(action==='add'?1:-1);
      updateScore(controls,Math.max(0,Math.min(maximum,value)),maximum);
    } else return;
    refreshTotals(card);
  }
  root.addEventListener('change',change);
  root.addEventListener('click',click);
  return () => {
    root.removeEventListener('change',change);
    root.removeEventListener('click',click);
  };
}
