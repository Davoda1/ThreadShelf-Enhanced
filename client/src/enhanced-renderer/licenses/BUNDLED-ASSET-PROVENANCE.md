# Bundled browser asset provenance

Run `python3 scripts/rebuild-renderer.py` from the source checkout. The command
installs the dedicated renderer lock with npm lifecycle scripts disabled and
checks the bytes, SHA-256 values and diagram inventory against the shipped files.
Use `--work-dir` to retain the esbuild metafile, outputs and generated package
inventory. The recipe is in `scripts/renderer-build/build.mjs`.

| Shipped asset | Bytes | SHA-256 |
| --- | ---: | --- |
| mathjax-tex-svg.js | 2108580 | `d4295dc33744836935c1399feece5159577b34c5c8ffb9f1c6324cd82e03a882` |
| mermaid.min.js | 5866056 | `3aa18056057651781b6a97e37f62f4d9f35258b110b94ffaef79c5b6a6520e8b` |


The original TeX-to-SVG file is identical in the official mathjax and mathjax-full
3.2.2 archives below. Its release source lock resolves speech-rule-engine 4.0.6
and mj-context-menu 0.6.1. The archive comparison and lock identify one version
marker byte changed from the public 3.2.1 TeX-to-SVG file.

[MathJax 3.2.2 source lock, SHA-256 `00f0b74ebffc35b314073e1aca264872284d5b55b0612cf74d530655a81dbb47`](https://raw.githubusercontent.com/mathjax/MathJax-src/ad8f5c21cb810236551da8c6512ba733e67357ee/package-lock.json)

The registry archives below were checked against their published integrity
values. The source member and SHA-256 identify each retained license text.
For FastDom the retained text is the complete License section of README.md.
The mj-context-menu source header comes from its release revision. Copies of
the Apache-2.0 terms are also supplied for that package. Non-npm parts of the
ELK layout engine are listed in [nested bundle provenance](NESTED-BUNDLE-PROVENANCE.md).

## Component sources

### @babel/helpers 7.29.2

- [Official package archive](https://registry.npmjs.org/@babel/helpers/-/helpers-7.29.2.tgz) · SHA-256 `edb7d97489daa002fb0fd74ca2ae4491dc118df6c589a098a42a7d3f31375813`
- Registry integrity `sha512-HoGuUs4sCZNezVEKdVcwqmZN8GoHirLUcLaYVNBK2J0DadGtdcqgr3BCbvH8+XUo4NGjNl3VOtSjEKNzqfFgKw==`
- [LICENSE.txt](mermaid-dependencies/babel--helpers-7.29.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `4be9d87b56a306293223b490c0d0b245e9e94f39884147bf051a6c7b825aeb30`

### @babel/helpers 7.29.7

- [Official package archive](https://registry.npmjs.org/@babel/helpers/-/helpers-7.29.7.tgz) · SHA-256 `87dcd8372e8f2d0225de852c9f810c23712616cc2681556f8f4292535b7e42c6`
- Registry integrity `sha512-1k2lAGRMfHTcwuNYcCNUmaUffmQv8KWMfh2iJUUeRlwlwH4FdNG7mfPI10NPfLHJFThE4Tyr4mv7kTNZOiPuBg==`
- [LICENSE.txt](mermaid-dependencies/babel--helpers-7.29.7/LICENSE.txt) from `package/LICENSE` · SHA-256 `4be9d87b56a306293223b490c0d0b245e9e94f39884147bf051a6c7b825aeb30`

### @braintree/sanitize-url 7.1.2

- [Official package archive](https://registry.npmjs.org/@braintree/sanitize-url/-/sanitize-url-7.1.2.tgz) · SHA-256 `fd9a220c24c5cdd406433cce1c3db7f09222d8f7977f0fe087aec914e1a63dc0`
- Registry integrity `sha512-jigsZK+sMF/cuiB7sERuo9V7N9jx+dhmHHnQyDSVdpZwVutaBu7WvNYqMDLSgFgfB30n452TP3vjDAvFC973mA==`
- [LICENSE.txt](mermaid-dependencies/braintree--sanitize-url-7.1.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `0984740e0c3d725c8044dec7edcefe1dbce180ef5a7bc710c251e19607000158`

### @chevrotain/cst-dts-gen 13.2.0

- [Official package archive](https://registry.npmjs.org/@chevrotain/cst-dts-gen/-/cst-dts-gen-13.2.0.tgz) · SHA-256 `c157cd28cf92702c3af7a2634dfb12524cdc38b91243fe1ddcc0b2c09a53c32b`
- Registry integrity `sha512-bA9dvWlhAUcHkNwU+8w9yiUxJPlj/Lm3VqS7MD+NbIR/7LmpNLuK/AWNFdCo/T3SK5ND0/UHf3IJvl/Jn/i6yg==`
- [LICENSE.txt](mermaid-dependencies/chevrotain--cst-dts-gen-13.2.0/LICENSE.txt) from `package/LICENSE.txt` · SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`

### @chevrotain/gast 13.2.0

- [Official package archive](https://registry.npmjs.org/@chevrotain/gast/-/gast-13.2.0.tgz) · SHA-256 `9e30e0bc48ef56a23b8c2138587b39a0805ae9a4679e56f9d8855d95875805eb`
- Registry integrity `sha512-bCARdAsG+eEbOveSXcOAC7pVxA04I1ionzeMOwIYf5NX7SaS7zgn4Dgug2BSqoL+iyKeMNSorQjsFSHJHsCNwg==`
- [LICENSE.txt](mermaid-dependencies/chevrotain--gast-13.2.0/LICENSE.txt) from `package/LICENSE.txt` · SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`

### @chevrotain/regexp-to-ast 13.2.0

- [Official package archive](https://registry.npmjs.org/@chevrotain/regexp-to-ast/-/regexp-to-ast-13.2.0.tgz) · SHA-256 `7ad58991f3bb9da70513559746faf373103bae4857c4e77fbf4efa1d3bd9ef0b`
- Registry integrity `sha512-kxpUkLtiaK09ph+dib+Yvm+3sWSnuwlo25gqfKRgTPNmF6H7uW4gVkMjaRdtnN783S9sM6vUNWh9CsxYX4QwKw==`
- [LICENSE.txt](mermaid-dependencies/chevrotain--regexp-to-ast-13.2.0/LICENSE.txt) from `package/LICENSE.txt` · SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`

### @chevrotain/utils 13.2.0

- [Official package archive](https://registry.npmjs.org/@chevrotain/utils/-/utils-13.2.0.tgz) · SHA-256 `f80040e4e1e6880a9c404e2ee33cff3329ae455efb3505bd9693cfe5bb5c93b9`
- Registry integrity `sha512-SzKYY68rseOrb9KILVzPsl6SjkQtdWw01SRGB5aCVI5kFcHltQsOYV3JB0Ffst72DgkvHCyDQ0NLwxtmCCf97Q==`
- [LICENSE.txt](mermaid-dependencies/chevrotain--utils-13.2.0/LICENSE.txt) from `package/LICENSE.txt` · SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`

### @iconify/utils 3.1.8

- [Official package archive](https://registry.npmjs.org/@iconify/utils/-/utils-3.1.8.tgz) · SHA-256 `841576152ed8fa5f8cf89de22875c77a6dd3d1ebd0604ac5b46dff4e4c0fec20`
- Registry integrity `sha512-+O6OVI44LJv3GEgH9SLfRiT0lII6WQtIaoUDj3/likUG8+Dc9DR6Q9UXs3d63wi7bYi+ogAlqZ/L2EhDeebHTA==`
- [license.txt](mermaid-dependencies/iconify--utils-3.1.8/license.txt) from `package/license.txt` · SHA-256 `a86793ac023162ce98b91899601c15f6712f44943163c4f92a0a4bf89152b3bf`

### @mermaid-js/parser 2.0.1

- [Official package archive](https://registry.npmjs.org/@mermaid-js/parser/-/parser-2.0.1.tgz) · SHA-256 `52a8dd04e0aae47dd2f17989f14cd60301abe81f5d7096305c6fd05fc7d83cc5`
- Registry integrity `sha512-j37dj/h6p6pots1L7pLPPNuABEEu9WP4OYg9pW1g+nYG331j0+3canE9OagtYdytYvdSAMG+2fKU5cxep6LgjA==`
- [LICENSE.txt](mermaid-dependencies/mermaid-js--parser-2.0.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `d374061c40bfb6f99c5033290caefda97a9b3e7e477e5ee02f487143ef2177e8`

### @upsetjs/venn.js 2.0.0

- [Official package archive](https://registry.npmjs.org/@upsetjs/venn.js/-/venn.js-2.0.0.tgz) · SHA-256 `23c5da5de5c23351c6c6ed891d6416284c05c618e2774bd55484a4c4bef321e4`
- Registry integrity `sha512-WbBhLrooyePuQ1VZxrJjtLvTc4NVfpOyKx0sKqioq9bX1C1m7Jgykkn8gLrtwumBioXIqam8DLxp88Adbue6Hw==`
- [LICENSE.txt](mermaid-dependencies/upsetjs--venn.js-2.0.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `6a3508febf2cfccfee96597394543a6154a4bb0b1f91f28404be42c09e9fcb54`

### browser-pack 6.1.0

- [Official package archive](https://registry.npmjs.org/browser-pack/-/browser-pack-6.1.0.tgz) · SHA-256 `13db68f814f0b0b943de116b36eee620f23eb857fba80c342791288cf0320dd1`
- Registry integrity `sha512-erYug8XoqzU3IfcU8fUgyHqyOXqIE4tUTTQ+7mqUjQlvnXkOO6OlT9c/ZoJVHYoAaqGxr09CN53G7XIsO4KtWA==`
- [LICENSE.txt](mermaid-dependencies/browser-pack-6.1.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `435a6722c786b0a56fbe7387028f1d9d3f3a2d0fb615bb8fee118727c3f59b7b`

### chevrotain 13.2.0

- [Official package archive](https://registry.npmjs.org/chevrotain/-/chevrotain-13.2.0.tgz) · SHA-256 `ce84df5e0b1e990a5f5f5b2e1b719ac63391489ad28ef6b9ae2703dde1c42233`
- Registry integrity `sha512-GTouk5YzgBxlTPCaDn5q0q2EJKkrYmnPF+HmF8v0Qo4r3iyPG7HJivkN1wthCXZcm3sIcZFpGTRovLPNdJNRCA==`
- [LICENSE.txt](mermaid-dependencies/chevrotain-13.2.0/LICENSE.txt) from `package/LICENSE.txt` · SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`

### chevrotain-allstar 0.5.0

- [Official package archive](https://registry.npmjs.org/chevrotain-allstar/-/chevrotain-allstar-0.5.0.tgz) · SHA-256 `86e2f455a782a9fcfaa0e7a3e4f06acad6cf2126becfe6d5d17ff7bc8b3dd17b`
- Registry integrity `sha512-KV7jVd28Qp4Kg9Ovhwlx5vyucoQxqxB22DLpxqRR2YDsHUHirr/NHAHx5bYk+bhJCD88xrLvOrfjlrrZRVa2Mg==`
- [LICENSE.txt](mermaid-dependencies/chevrotain-allstar-0.5.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `1db2cfbc7ce5fa3b82699b4ac4badce8984084d25b5308ece00f5c9b1381a0a5`

### cose-base 1.0.3

- [Official package archive](https://registry.npmjs.org/cose-base/-/cose-base-1.0.3.tgz) · SHA-256 `a20640fb8c1a2cf226eb9195785e9f714ba1cce1e80cb8f48d131d1bc0909d18`
- Registry integrity `sha512-s9whTXInMSgAp/NVXVNuVxVKzGH2qck3aQlVHxDCdAEPgtMKwc4Wq6/QKhgdEdgbLSi9rBTAcPoRa6JpiG4ksg==`
- [LICENSE.txt](mermaid-dependencies/cose-base-1.0.3/LICENSE.txt) from `package/LICENSE` · SHA-256 `5fb3cf4a14c3c5af6e473a192df8bca10c77754e3a0c6492c79fb92a76a5478a`

### cose-base 2.2.0

- [Official package archive](https://registry.npmjs.org/cose-base/-/cose-base-2.2.0.tgz) · SHA-256 `612ec91a30b7f2dc158cca4846eeea1b7f89a97fc672951da3c1932107de6da8`
- Registry integrity `sha512-AzlgcsCbUMymkADOJtQm3wO9S3ltPfYOFD5033keQn9NJzIbtnZj+UdBJe7DYml/8TdbtHJW3j58SOnKhWY/5g==`
- [LICENSE.txt](mermaid-dependencies/cose-base-2.2.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `5fb3cf4a14c3c5af6e473a192df8bca10c77754e3a0c6492c79fb92a76a5478a`

### cytoscape 3.35.1

- [Official package archive](https://registry.npmjs.org/cytoscape/-/cytoscape-3.35.1.tgz) · SHA-256 `50e442572bcfb79abd1e373f204b9dc2a9ff8955ec0ed97ce829f2ec61c78248`
- Registry integrity `sha512-Eq7vF+RzjDVmUrfm/FpgVHHhnHKEjHLhbLlvbLfsUnDYgQHZ3WoQzMUWPz5F5OCDSBmoobMmL5xGqvrPOmzcAg==`
- [LICENSE.txt](mermaid-dependencies/cytoscape-3.35.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `eb319c6e6f233607f71e8e2f450391751883cfc0eeb3ca7ef574c13d1d9c2203`
- [license-update.mjs](mermaid-dependencies/cytoscape-3.35.1/license-update.mjs) from `package/license-update.mjs` · SHA-256 `4a5a644717fc90d678e8fbbc537a08452d0566726710eef47b196abd6363e635`

### cytoscape-cose-bilkent 4.1.0

- [Official package archive](https://registry.npmjs.org/cytoscape-cose-bilkent/-/cytoscape-cose-bilkent-4.1.0.tgz) · SHA-256 `9df46b10952452b1d2a5d4cd942f70709a037bc6b7ef25cf1d9fb70be73bb950`
- Registry integrity `sha512-wgQlVIUJF13Quxiv5e1gstZ08rnZj2XaLHGoFMYXz7SkNfCDOOteKBE6SYRfA9WxxI/iBc3ajfDoc6hb/MRAHQ==`
- [LICENSE.txt](mermaid-dependencies/cytoscape-cose-bilkent-4.1.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `440fc58a56a12814e417d2b341da89b050da052dc75bdb235607d37ec5fe74ef`

### cytoscape-fcose 2.2.0

- [Official package archive](https://registry.npmjs.org/cytoscape-fcose/-/cytoscape-fcose-2.2.0.tgz) · SHA-256 `4e1f30e1821fdd4b66f21043c8ea40a8e2ad0ba75e4ccdd2c24d289cf5595432`
- Registry integrity `sha512-ki1/VuRIHFCzxWNrsshHYPs6L7TvLu3DL+TyIGEsRcvVERmxokbf5Gdk7mFxZnTdiGtnA4cfSmjZJMviqSuZrQ==`
- [LICENSE.txt](mermaid-dependencies/cytoscape-fcose-2.2.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `2837634f403949215760fcdd2fa1ed0c64875d02099ecc8318c704b852f1421d`

### d3 7.9.2

- [Official package archive](https://registry.npmjs.org/d3/-/d3-7.9.2.tgz) · SHA-256 `f0c1d2c2479907a6e3265370d0fd715f7aef0f561cdd2b415df385ba7df9d1aa`
- Registry integrity `sha512-ZKb/mONPVKzaO5UlcWcwN8bS4ezvQaYu+bsou+XgNABdGC800kwH651ADTbbTxMPHW13UlvbQafdmJQDk1w7Mg==`
- [LICENSE.txt](mermaid-dependencies/d3-7.9.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-array 2.12.1

- [Official package archive](https://registry.npmjs.org/d3-array/-/d3-array-2.12.1.tgz) · SHA-256 `3795da9bd345fc440b82be032400c538298e021b559ca48342fe9647e44bb86b`
- Registry integrity `sha512-B0ErZK/66mHtEsR1TkPEEkwdy+WDesimkM5gpZr5Dsg54BiTA5RXtYW5qTLIAcekaS9xfZrzBLF/OAkB3Qn1YQ==`
- [LICENSE.txt](mermaid-dependencies/d3-array-2.12.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `0747bebeb06b10954913149be9b9a8bdf6fad3e6fdcbd9f9524e7a94c13d2cea`

### d3-array 3.2.5

- [Official package archive](https://registry.npmjs.org/d3-array/-/d3-array-3.2.5.tgz) · SHA-256 `90139c20a9a7678badb0ddeb9aafd504c935dc24f5a53c3e61ccf866e4479572`
- Registry integrity `sha512-Th8qGXoBalmWsstpkuhmBuTsBQIFqYOJtjlBvNVvBfJ8E3uYusBUwUR8HU20U0qKKQkgCvKyR1YjiozWadk5QA==`
- [LICENSE.txt](mermaid-dependencies/d3-array-3.2.5/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-axis 3.0.1

- [Official package archive](https://registry.npmjs.org/d3-axis/-/d3-axis-3.0.1.tgz) · SHA-256 `9e888846a98d37ebe1981a10fb3da978df43aa4c49464d8d724ced0166e5aa87`
- Registry integrity `sha512-E5QCXfaf/uJZEHHiqoWRq+bQEm2PzoVFv2rDC7CZ3wwI0MjfMW3w83J3ubobG4IJj3lShAI5eiPJhOu/8wHofA==`
- [LICENSE.txt](mermaid-dependencies/d3-axis-3.0.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-brush 3.0.1

- [Official package archive](https://registry.npmjs.org/d3-brush/-/d3-brush-3.0.1.tgz) · SHA-256 `2582be6cae01e6145e4cd0261903380181c77ed84b688493e6ff1f0797297487`
- Registry integrity `sha512-L5Glqa/Gb7LU3ndIOMtA5mDzlJ0aXKp5ELP2X09ctWF23jO7+faIUVDbmaIi+D6k3EemXFWn1F3lkfguExoVhA==`
- [LICENSE.txt](mermaid-dependencies/d3-brush-3.0.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-chord 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-chord/-/d3-chord-3.0.2.tgz) · SHA-256 `7d0dcf516d45f67cb6961c57782173a0772c43567e804cb44f6cc80d0f68c996`
- Registry integrity `sha512-cGmADo5M2PTi3ewJZ2lcE32eURd4JmHtQ5JwRIUcas5L1SXqufG9yPyjWp8fW0gRi7aZi9bgbZPFZO1eyZ+1CQ==`
- [LICENSE.txt](mermaid-dependencies/d3-chord-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-color 3.1.1

- [Official package archive](https://registry.npmjs.org/d3-color/-/d3-color-3.1.1.tgz) · SHA-256 `a1a3e15ea444d7af2f54c890f24afd07f71d3804852e0cd95de3865529eff607`
- Registry integrity `sha512-lfab8x0Bj0UO7SNsY8dZSbNIA6ipbkE3X0NG9nqjCu6CfCHZseuDnOSJY7hidKrjpP++i1M2qT+FlAdPKYRilA==`
- [LICENSE.txt](mermaid-dependencies/d3-color-3.1.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-contour 4.0.3

- [Official package archive](https://registry.npmjs.org/d3-contour/-/d3-contour-4.0.3.tgz) · SHA-256 `880dd44c9618e5d30665ba87db2d0ab37a66f3c4ddfd62cff4707653e5295fa7`
- Registry integrity `sha512-5DYURc8KwXPOhSUBblU0P9rVcArsSPxPOxsfO0Eud0s28oU0sB2e80aRHRL9AZW3usT8ikFKyIHpHHLNWLdRVA==`
- [LICENSE.txt](mermaid-dependencies/d3-contour-4.0.3/LICENSE.txt) from `package/LICENSE` · SHA-256 `12e8f2deb66dc94bcd002b4257c67f165a15585896a8b91fd817457cd3b28603`

### d3-delaunay 6.0.6

- [Official package archive](https://registry.npmjs.org/d3-delaunay/-/d3-delaunay-6.0.6.tgz) · SHA-256 `642eef95edb32cba9b7c7d2d6dc0c201fad3f7ce4f9a45c5c13c0f253b8621d1`
- Registry integrity `sha512-DMQIEvSJhZCB6pwedcXaAlQ+MeKU5LlM2XakKtc73b/VM+RBiI1SRXycOEOKg2jsKj4zZ9F0KGYG6nCGwwWu/g==`
- [LICENSE.txt](mermaid-dependencies/d3-delaunay-6.0.6/LICENSE.txt) from `package/LICENSE` · SHA-256 `f7e8b7069fb78f477175e34302c56b62e73aa0b70a48b64510817d6390094414`

### d3-dispatch 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-dispatch/-/d3-dispatch-3.0.2.tgz) · SHA-256 `a7761dc785dd08d6b3c57c92bb245b581cfe36e6a581687142a2b6f3df104b23`
- Registry integrity `sha512-sAzH4Y4nsLo8eSqw5jKiZt+LU2wZmL/qS+OkxQGjhwazB/D7TY34R/QK1eshfGr7cZEKymKZ/Haem7m+lu98Sg==`
- [LICENSE.txt](mermaid-dependencies/d3-dispatch-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-drag 3.0.1

- [Official package archive](https://registry.npmjs.org/d3-drag/-/d3-drag-3.0.1.tgz) · SHA-256 `eba2676ca8fa25c2e75da5db59dafe83b7e830f8bd6729a0994b6560763f6e63`
- Registry integrity `sha512-OWeoayCq8J69hUIjvL+Mb6Q6Oaj/fyHV5XaXByEUAG+JUjIfTGDnk3qGpcXrD3VmQ3BSV96fcbM6fqq7C0tbPA==`
- [LICENSE.txt](mermaid-dependencies/d3-drag-3.0.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-dsv 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-dsv/-/d3-dsv-3.0.2.tgz) · SHA-256 `aec495582edab68b182e732260b9bdc4661f40cc391e93ca5d62cb303d525550`
- Registry integrity `sha512-FUnXhX7I4/AXyRCZzwfZTDGSq8PGZ4oR0tiCBqNGOZMsDrQ+6sIWNQnBzcCGhzJKZ6uCvCezTwflUqI209RRiQ==`
- [LICENSE.txt](mermaid-dependencies/d3-dsv-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `86dfa68e0bbd9a3c151e4c97be48fe58bb56023eff2e796552668fd838a4b69a`

### d3-ease 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-ease/-/d3-ease-3.0.2.tgz) · SHA-256 `8c9a9f83a8184a22e166eab8f50f66bcf21399fff54410c202548a15fbe44ea9`
- Registry integrity `sha512-B5znKqRmKROAN4oHWQ50W/qisVjA9GXh2WMsVKdFVp4DxWmcrOsweqgUOUVsv5th96kwaZlokU6SlV4J3gak1w==`
- [LICENSE.txt](mermaid-dependencies/d3-ease-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `82f2a38e51f9013690c0cea086e901b33e51b5f0c3ba837941d7a58073c72917`

### d3-fetch 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-fetch/-/d3-fetch-3.0.2.tgz) · SHA-256 `1cb28e5f5502b329e0b6c1a445c308e9609c0f6b1ce476d3f408f48d0e467dd6`
- Registry integrity `sha512-1wGF62bgjMRbF6mqbD+6rRWBL2hwWVYQjFO2UP3Wm1nIAvJZKaQxXM5caVY7athoCa8wIq9lCf7g44lPWFk50g==`
- [LICENSE.txt](mermaid-dependencies/d3-fetch-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `055e5433e596100f2f10cf4e591f3d480e2b00a44e0956f8aca974bc13cab244`

### d3-force 3.0.1

- [Official package archive](https://registry.npmjs.org/d3-force/-/d3-force-3.0.1.tgz) · SHA-256 `8e6c6ec6c684d1246eed13fc7874c32d830f4bda092877677c4718c86d511238`
- Registry integrity `sha512-kAaaHLFebBYwgi5cYBXAI8vKrQFMCD2MEswj2QuPKKbdU1wYLc8WXtS7O8F/b6POCIe3gJjY6hkDstHi1yMETQ==`
- [LICENSE.txt](mermaid-dependencies/d3-force-3.0.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-format 3.1.3

- [Official package archive](https://registry.npmjs.org/d3-format/-/d3-format-3.1.3.tgz) · SHA-256 `ea7eb24446771f1c68657185b831b4e0aa157b92adc5b9bb19bbe5cfcb7e30bb`
- Registry integrity `sha512-+F+/49swqmGuQJmSKnVMIDH/QkEFV5li9QRj0xm/KhyAUBv099O5PrvpQFxBp24PYph17Mnvt9mjKQV0ii0nMA==`
- [LICENSE.txt](mermaid-dependencies/d3-format-3.1.3/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-geo 3.1.2

- [Official package archive](https://registry.npmjs.org/d3-geo/-/d3-geo-3.1.2.tgz) · SHA-256 `e0ffa43f5a2134cf03d2797e985025250d8d3608b1d90336938c9dd4d4b97dc7`
- Registry integrity `sha512-5R8ZgDQorIxmauv7R6gpE/ndz+Z0qAZssigq0aXFdvPHdY41RqtW02jrRUQAL724NdPABYXo1+gQEGBBr7uKNg==`
- [LICENSE.txt](mermaid-dependencies/d3-geo-3.1.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `3ded44a2c7935c8f5236f0543069406fdf7256b61b9eaeaddd007e80f19bc959`

### d3-hierarchy 3.1.3

- [Official package archive](https://registry.npmjs.org/d3-hierarchy/-/d3-hierarchy-3.1.3.tgz) · SHA-256 `d0c3dbb2d2fc5273e03289343b3985fadef07b3968ce53d59c957d3949f9d22a`
- Registry integrity `sha512-GRajN5ZcnEwYFWqqdzhG1qJ3+fDg6WWzk47TJg7ePY7yvYAgRfD2r1mUx+wviBOWuCwamCUzjwMSdato43jbGA==`
- [LICENSE.txt](mermaid-dependencies/d3-hierarchy-3.1.3/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-interpolate 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-interpolate/-/d3-interpolate-3.0.2.tgz) · SHA-256 `cd6a0769a2cef69ae18191750f5ea927c5aefc817e74d4d57866c98642ed0de9`
- Registry integrity `sha512-IRzGU62DtxhvsnSTWMQIdnoZ6gA+BCWwBon1EJI6SjoN595799b6z/QRBzXfFhE8iupUPp3042yBNo0STPqnzQ==`
- [LICENSE.txt](mermaid-dependencies/d3-interpolate-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-path 1.0.9

- [Official package archive](https://registry.npmjs.org/d3-path/-/d3-path-1.0.9.tgz) · SHA-256 `2c10702bad9be578f0827d00e45010ae59cb67165f65462e5c781913a5505db1`
- Registry integrity `sha512-VLaYcn81dtHVTjEHd8B+pbe9yHWpXKZUC87PzoFmsFrJqgFwDe/qxfp5MlfsfM1V5E/iVt0MmEbWQ7FVIXh/bg==`
- [LICENSE.txt](mermaid-dependencies/d3-path-1.0.9/LICENSE.txt) from `package/LICENSE` · SHA-256 `b8265327ab678f554800e71188b1cc6b1ff57522e292d2b1c0be66f27cf328b6`

### d3-path 3.1.1

- [Official package archive](https://registry.npmjs.org/d3-path/-/d3-path-3.1.1.tgz) · SHA-256 `024de6799bd2b8005f7ce4e3f32eec9cd019d7fc2489776c57b863d07cdb8fb1`
- Registry integrity `sha512-jsbgV8zIT38ReB9O7X7gcLndTQRONSqNNd+oGIaTBdUug4r5jFmp0N6RY9R5GWbdUDucn0qoTGyfjapT4tDhcg==`
- [LICENSE.txt](mermaid-dependencies/d3-path-3.1.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `f5dff44740d51a1849b4d16b657eccf60577fb5d28d8ee46d33dcc780a11f94a`

### d3-polygon 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-polygon/-/d3-polygon-3.0.2.tgz) · SHA-256 `55d0a0513acecf6a1917d90e1353662a1c4160ef7a42db86b419700a2916aca1`
- Registry integrity `sha512-WAUvPudGU1Dn4mDPfb6+JnnbeVEV53hG/BoT+bxts6AkZsOpTEiV1jHYX+2vtwCICNFG9Wxv8QS+eW1zE/Dwfg==`
- [LICENSE.txt](mermaid-dependencies/d3-polygon-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-quadtree 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-quadtree/-/d3-quadtree-3.0.2.tgz) · SHA-256 `92db92a8f02bd86e25185833f453bb8f179e8a2ff62321461d47627df76ac9c1`
- Registry integrity `sha512-9Lu9mqJKRbIk0d6mKDjpvPURaPdwHVK5CYbcdd0/4vBgz4ldz/7TIOse3kNERsByGNfld58KEco507AztJWyTQ==`
- [LICENSE.txt](mermaid-dependencies/d3-quadtree-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-random 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-random/-/d3-random-3.0.2.tgz) · SHA-256 `02501fb58a7e50891b0cf1febec6a221dcc98c33d6bd96e95d2244bb439e7adb`
- Registry integrity `sha512-PxJi9LNV+7mulaYO77nd+oGurXGL1fhedXjHnB3pWLUcqDnQtF4VASoqnQGHgoXLByVdv5QJ/2kfwkGn5HTS8g==`
- [LICENSE.txt](mermaid-dependencies/d3-random-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-sankey 0.12.3

- [Official package archive](https://registry.npmjs.org/d3-sankey/-/d3-sankey-0.12.3.tgz) · SHA-256 `6bd8cdb143d4088ff38179def70954419868d4b95f136c168ffef2dad004ff22`
- Registry integrity `sha512-nQhsBRmM19Ax5xEIPLMY9ZmJ/cDvd1BG3UVvt5h3WRxKg5zGRbvnteTyWAbzeSvlh3tW7ZEmq4VwR5mB3tutmQ==`
- [LICENSE.txt](mermaid-dependencies/d3-sankey-0.12.3/LICENSE.txt) from `package/LICENSE` · SHA-256 `2bf785e778d67a4f5266cffcd4f2cc5bb98cde73791666e7efeb8002ba32dfa5`

### d3-scale 4.0.3

- [Official package archive](https://registry.npmjs.org/d3-scale/-/d3-scale-4.0.3.tgz) · SHA-256 `08acf42ba283a2197ff1f35c2c644fdbbe902cae0a8ba478590e7d2bda6b7838`
- Registry integrity `sha512-66cWobCNzcMvlfoaDHCxuIv9TBUWG1BLOWdv9kHHFuCr1JdqAWPvTmsaEYDD5NRMyWZ5+7u0GqiCDfMXMqh3hg==`
- [LICENSE.txt](mermaid-dependencies/d3-scale-4.0.3/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-scale-chromatic 3.1.1

- [Official package archive](https://registry.npmjs.org/d3-scale-chromatic/-/d3-scale-chromatic-3.1.1.tgz) · SHA-256 `52ff96282fbd5f481bd0ac76f5c1c983f2e005d3dd51614b1982a8b22859b98e`
- Registry integrity `sha512-lA5gfN2yMvmChubmptnDiBfeGpHD7Yb1EbvCz0TZE0WHXhyR6W2allPuhKtzV5ILQRqeOdefF0qYtERReLUBDg==`
- [LICENSE.txt](mermaid-dependencies/d3-scale-chromatic-3.1.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `667e7fd523c85aefbe152167ae59d6cdc0f944720c11d1f17ecef8783d1dcb9b`

### d3-selection 3.0.1

- [Official package archive](https://registry.npmjs.org/d3-selection/-/d3-selection-3.0.1.tgz) · SHA-256 `d0662f266b67486711eed5a3dabac99b866d9bb944aebd077afddbe2be9e40bd`
- Registry integrity `sha512-ODSf35vqCrlCfp7hrm0eZjvOosSXSYLjqvIlhMBV9q9VOx7EBJG6pc+uXBswEZNJgCGJ+qnKYcWutbZDIxe/Xg==`
- [LICENSE.txt](mermaid-dependencies/d3-selection-3.0.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-shape 1.3.7

- [Official package archive](https://registry.npmjs.org/d3-shape/-/d3-shape-1.3.7.tgz) · SHA-256 `d19261dad8ff192357db2720d57c1786dbfb8c9f42eafe577cb7c4d5b473fd0e`
- Registry integrity `sha512-EUkvKjqPFUAZyOlhY5gzCxCeI0Aep04LwIRpsZ/mLFelJiUfnK56jo5JMDSE7yyP2kLSb6LtF+S5chMk7uqPqw==`
- [LICENSE.txt](mermaid-dependencies/d3-shape-1.3.7/LICENSE.txt) from `package/LICENSE` · SHA-256 `7eea8533ea92bd8c32a901e89ecb0305890905bb12711449565ddff96891146d`

### d3-shape 3.2.1

- [Official package archive](https://registry.npmjs.org/d3-shape/-/d3-shape-3.2.1.tgz) · SHA-256 `ed6cec23ab111571064f38e997fe9112d0fe5624629d9190eb227ffdb752d436`
- Registry integrity `sha512-dm2o+lbKdzg9tY7GEag/dB9hcbodLfwkE/DkvqbELJXaMz0yKzWWhZqhbI7CKubukA7HnRyz0avdtvi7EPxPvw==`
- [LICENSE.txt](mermaid-dependencies/d3-shape-3.2.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-time 3.1.1

- [Official package archive](https://registry.npmjs.org/d3-time/-/d3-time-3.1.1.tgz) · SHA-256 `1a81858956c04d88f06aca5afacc099d241828887d5a52fb4a69db285fdfe394`
- Registry integrity `sha512-Ze7rjrhMzdeulh0/hjcfFj7XLAHOfowtEMfsoG6DU866HPynQNW7Wfen6hzXcqKTv8XzxvF6Hzr5XD6bMHr2ug==`
- [LICENSE.txt](mermaid-dependencies/d3-time-3.1.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-time-format 4.1.1

- [Official package archive](https://registry.npmjs.org/d3-time-format/-/d3-time-format-4.1.1.tgz) · SHA-256 `56daddd64407ca6e6631d13e16618e17b077fbd5e2a35df6994206c6dce2650d`
- Registry integrity `sha512-22XaqjyCjpqgda20erhsOjGmC3vvYwTNYniKAd45W5UWLDF43moeOuV9qYpRqobIlsnK0UhnKZjUUJm3VgORUA==`
- [LICENSE.txt](mermaid-dependencies/d3-time-format-4.1.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-timer 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-timer/-/d3-timer-3.0.2.tgz) · SHA-256 `94b4d053d0061bfb7a3461234a5a14d5b3200e6dbb28d148559ed91ba787661c`
- Registry integrity `sha512-1Il1aliroVSErrv5aulRBxAY+7+DnaoLIWGd1C6SsBTWDeobWiP/V69vwb8vT6abR1kKwaNe1196pmaQ1fK90A==`
- [LICENSE.txt](mermaid-dependencies/d3-timer-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-transition 3.0.2

- [Official package archive](https://registry.npmjs.org/d3-transition/-/d3-transition-3.0.2.tgz) · SHA-256 `64b03c10295a81208cc1c6185b1cafb4817446d94e3c945fc28b68f959d42726`
- Registry integrity `sha512-RcjCsdFgyFoDB+QXLC5m60ZkTN0k9zH+ovoLlTdJnDS1AbfbcuowiM4pCKSTOclNibS4f4J4cbv2m7O7y8NTOQ==`
- [LICENSE.txt](mermaid-dependencies/d3-transition-3.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### d3-zoom 3.0.1

- [Official package archive](https://registry.npmjs.org/d3-zoom/-/d3-zoom-3.0.1.tgz) · SHA-256 `07d5a89d19dca1c4b996fc60865d8b0da1d8dca8e0f7fa09f49e38e02fd11982`
- Registry integrity `sha512-kfjD3BDQu/FOatpZ6JdMSyIoDwTxIpI29ySTI2J5ZlDaH1WbuJGQJ2Q9oJkWTEZEW98j6idezoomSD3Cn2zwiw==`
- [LICENSE.txt](mermaid-dependencies/d3-zoom-3.0.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `2a6d2d5f32ba0b755ddbc1c833f766e30cdbe6ebe9a6d4e3e24427721f0b63d3`

### dagre-d3-es 7.0.14

- [Official package archive](https://registry.npmjs.org/dagre-d3-es/-/dagre-d3-es-7.0.14.tgz) · SHA-256 `488d146fc076978029da937a54628f840dbbcb48e6f95ea79e6c58cc384fe157`
- Registry integrity `sha512-P4rFMVq9ESWqmOgK+dlXvOtLwYg0i7u0HBGJER0LZDJT2VHIPAMZ/riPxqJceWMStH5+E61QxFra9kIS3AqdMg==`
- [LICENSE.md](mermaid-dependencies/dagre-d3-es-7.0.14/LICENSE.md) from `package/LICENSE.md` · SHA-256 `d01eb84ccce437dbf5fd40853bceea0f287930920acea066597a4a25ead63858`

### dayjs 1.11.23

- [Official package archive](https://registry.npmjs.org/dayjs/-/dayjs-1.11.23.tgz) · SHA-256 `7da0ff55ddb6d4050b91ea0a11a8e9d92c048305155039387373f20be080e594`
- Registry integrity `sha512-QDTCU0M0MxR3hQfnlDJfwekQiaanm1ubOD231u73WBckQ/fsamwRLiE2GBz6D3a/xF1NgfiDLJjXBa1hYOYTtQ==`
- [LICENSE.txt](mermaid-dependencies/dayjs-1.11.23/LICENSE.txt) from `package/LICENSE` · SHA-256 `5faab7526d055651be3aab769d58897be6bd91f3d39d137f25f12dba1b31d5dc`

### delaunator 5.1.0

- [Official package archive](https://registry.npmjs.org/delaunator/-/delaunator-5.1.0.tgz) · SHA-256 `d4654ecf8da70c86c3d92805110e7c1cbac97332d6298e04f7572ff1352d81ee`
- Registry integrity `sha512-AGrQ4QSgssa1NGmWmLPqN5NY2KajF5MqxetNEO+o0n3ZwZZeTmt7bBnvzHWrmkZFxGgr4HdyFgelzgi06otLuQ==`
- [LICENSE.txt](mermaid-dependencies/delaunator-5.1.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `0b348fff56384b43dbb37593906904e56d0f9deb51eae590d4dc6d427fbf1808`

### dompurify 3.5.1

- [Official package archive](https://registry.npmjs.org/dompurify/-/dompurify-3.5.1.tgz) · SHA-256 `a13c474a366d6541480de303d81602ee7c5c2f1f4f343e8ccb0cc004a4e9e7ca`
- Registry integrity `sha512-9fRTM0QJhaSDzR2y4Ym59AW3J3wvNIsQrFQmDilCsExEA/Daks2t5UXh75tE38PB7v8S2/3+JP1UT89Zo9YvEg==`
- [LICENSE.txt](mermaid-dependencies/dompurify-3.5.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`
- [LICENSE-MPL.txt](mermaid-dependencies/dompurify-3.5.1/LICENSE-MPL.txt) from `package/LICENSE-MPL` · SHA-256 `fab3dd6bdab226f1c08630b1dd917e11fcb4ec5e1e020e2c16f83a0a13863e85`

### elkjs 0.12.2

- [Official package archive](https://registry.npmjs.org/elkjs/-/elkjs-0.12.2.tgz) · SHA-256 `040103d531c9c2f8565c1f7476c6658040dfaa623e0462fe3dca15c254e086e2`
- Registry integrity `sha512-YC42gyUwsOeKWB/EVTr1abEnNhDEoz+qeLshCBufNW0qrJPcxk+/s1lih4Sbke4BOgjficJGvJ2D9jL/QTC/ew==`
- [LICENSE.md](mermaid-dependencies/elkjs-0.12.2/LICENSE.md) from `package/LICENSE.md` · SHA-256 `637e81f4a1b6b4079535c499fca05e238cf7605c1ff5b76d60d7da7ce96700c9`

### es-toolkit 1.53.2

- [Official package archive](https://registry.npmjs.org/es-toolkit/-/es-toolkit-1.53.2.tgz) · SHA-256 `6225104cf8cdbfc28dbc22d64aab556bfeef6fa8ad067623e10f2ea3d24614cd`
- Registry integrity `sha512-iUqZ+NlwH4jUgRmXZUxFBsV/9762TQEa1O4IXLFBmDEjVHScBytKuseX23I0+v9ShZ5MYxEx6WKNzm6IPnex8g==`
- [LICENSE.txt](mermaid-dependencies/es-toolkit-1.53.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `51f3674294d988d89dbebd31273baaeb3c697a15482d9699b14d1fded2e132a7`
- [NOTICE.txt](mermaid-dependencies/es-toolkit-1.53.2/NOTICE.txt) from `package/NOTICE` · SHA-256 `11ee5e3bce9b0a4dde7f73811caf98978e710228d891c3111ad8ef8d7d2a916f`

### fastdom 1.0.12

- [Official package archive](https://registry.npmjs.org/fastdom/-/fastdom-1.0.12.tgz) · SHA-256 `15e452be64ae3661c3cc9d736524ebb689c23f162765d60741dcc518ec182265`
- Registry integrity `sha512-LB+xjSTEbjHE1cWsxu+tN2Xqr1kpi+V9aADI7sVM5ZMaXyYGPHULQMzpJMYqOTULK/73pUkWVzzObFRBkPr+hg==`
- [README-LICENSE.txt](mermaid-dependencies/fastdom-1.0.12/README-LICENSE.txt) from `package/README.md` · SHA-256 `df2ae14f12f31864acef768195afe4584b08a257f25925f49884619279f02f37`

### fmin 0.0.4

- [Official package archive](https://registry.npmjs.org/fmin/-/fmin-0.0.4.tgz) · SHA-256 `72a4a30b0c4156fba64269d4c29d3006925c1c821890b06c32e762a560f74de4`
- Registry integrity `sha512-GDebBdizW6g1F5Kxm/y/D0bKjc8zBeIeGEXpgDuGejMyeaafuLkKZRxEzWKqehDRipxQ8h0cLhdDRCsx6T0t4w==`
- [LICENSE.txt](mermaid-dependencies/fmin-0.0.4/LICENSE.txt) from `package/LICENSE` · SHA-256 `e4503e78185bff178d3ee91835f082d05771da1b3a2d795f17e03a40251bab77`

### gl-matrix 3.4.3

- [Official package archive](https://registry.npmjs.org/gl-matrix/-/gl-matrix-3.4.3.tgz) · SHA-256 `b1ec4d97dc97f9884f5f017b7f9c3555884b4d3191534cdc59b7ede27dc4ea75`
- Registry integrity `sha512-wcCp8vu8FT22BnvKVPjXa/ICBWRq/zjFfdofZy1WSpQZpphblv12/bOQLBC1rMM7SGOFS9ltVmKOHil5+Ml7gA==`
- [LICENSE.md](mermaid-dependencies/gl-matrix-3.4.3/LICENSE.md) from `package/LICENSE.md` · SHA-256 `f87e6877ea01390f34e32b1a618c3e5a718d0d57c4730d8195681419bcdc64d3`

### hachure-fill 0.5.2

- [Official package archive](https://registry.npmjs.org/hachure-fill/-/hachure-fill-0.5.2.tgz) · SHA-256 `d816b83fea8b39161ef35c46f5080a0a7e406dce39ebf26f1ec8a1daea06a837`
- Registry integrity `sha512-3GKBOn+m2LX9iq+JC1064cSFprJY4jL1jCXTcpnfER5HYE2l/4EfWSGzkPa/ZDBmYI0ZOEj5VHV/eKnPGkHuOg==`
- [LICENSE.txt](mermaid-dependencies/hachure-fill-0.5.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `5e807b516a9be9229ed459880bf353a336e2d947867247290680d437017be391`

### heap 0.2.7

- [Official package archive](https://registry.npmjs.org/heap/-/heap-0.2.7.tgz) · SHA-256 `091e62101e93e9a8089ca14c833c958fb1b8225f59086bb6e2b72110ec1de42a`
- Registry integrity `sha512-2bsegYkkHO+h/9MGbn6KWcE45cHZgPANo5LXF7EvWdT0yT2EguSVO1nDgU5c8+ZOPwp2vMNa7YFsJhVcDR9Sdg==`
- [LICENSE.txt](mermaid-dependencies/heap-0.2.7/LICENSE.txt) from `package/LICENSE` · SHA-256 `e78f28382ac236a42dcbc16caaaaf2e76da55ddc67053a8bcb3aabdfc72df9cc`

### internmap 2.0.3

- [Official package archive](https://registry.npmjs.org/internmap/-/internmap-2.0.3.tgz) · SHA-256 `39d1936831a4d3f2bd6e088db28a10de4458d823f652c36b2c808bf5b978c48d`
- Registry integrity `sha512-5Hh7Y1wQbvY5ooGgPbDaL5iYLAPzMTUrjMulskHLH6wnv/A+1q5rgEaiuqEjB+oxGXIVZs1FF+R/KPN3ZSQYYg==`
- [LICENSE.txt](mermaid-dependencies/internmap-2.0.3/LICENSE.txt) from `package/LICENSE` · SHA-256 `9ea8903938dab5f12c4572d60725069bec2d1b0dc3bcc210b09bae946a5ebb1f`

### js-yaml 4.3.2

- [Official package archive](https://registry.npmjs.org/js-yaml/-/js-yaml-4.3.2.tgz) · SHA-256 `c7b241d2224cf9253ff53854aa4cee87da91bd889c4d0fa3a3ffd1041ecee5b1`
- Registry integrity `sha512-SFNOvSJ+Dgf/9An904Yx+CgSlIPCkIpao4qo51lpee25TIRejdH3rhR4EZMGoNx3/TP3O+wzWuiTFl4sqbltzA==`
- [LICENSE.txt](mermaid-dependencies/js-yaml-4.3.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `a07bc24468b9654ce76a547d47a2db282d07733b715db4c73a98bd63961f9550`

### katex 0.19.1

- [Official package archive](https://registry.npmjs.org/katex/-/katex-0.19.1.tgz) · SHA-256 `24da5a599eb2fcede2e270b99a6ff48bca816beecc95feeb84e8cccbd1bb34fd`
- Registry integrity `sha512-jG8uKntjSEcm2EpQOh0XturpPuuC9r3Sq5HLHdsFdWZT27E672SF19QEi+of0/YeOy15lDgRhKvr5614uRrEfA==`
- [LICENSE.txt](mermaid-dependencies/katex-0.19.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `766ccc1f306c885aa45542a9846bbd0a505b27a0374f146778171c2254ce18e3`

### khroma 2.1.0

- [Official package archive](https://registry.npmjs.org/khroma/-/khroma-2.1.0.tgz) · SHA-256 `8963d209f3a682374d7f7e45e5fa361a58fc060c8528df6656fae0fc7c508110`
- Registry integrity `sha512-Ls993zuzfayK269Svk9hzpeGUKob/sIgZzyHYdjQoAdQetRKpOLj+k/QQQ/6Qi0Yz65mlROrfd+Ev+1+7dz9Kw==`
- [license.txt](mermaid-dependencies/khroma-2.1.0/license.txt) from `package/license` · SHA-256 `66b333b0f66759a0b710459e03f7029abe17f4358114a128d2c972e642961b49`

### langium 4.4.0

- [Official package archive](https://registry.npmjs.org/langium/-/langium-4.4.0.tgz) · SHA-256 `d3bfb230ec50ed70632f9f8aeb90ba6b5c570a580211df38fb193f9c937dc6d3`
- Registry integrity `sha512-VFIFtohpsmJeQ+LkaeuUNtyvkklecklI0FSLxFS8JfiGABE9XCpUJwYUNnLk6C2aOyk0w99tNlvd0pmbJ2AW/w==`
- [LICENSE.txt](mermaid-dependencies/langium-4.4.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `599bf70b4e55f06250571d103dbd8441e0c47cb7f858c0147ca312ce38e9ef2a`

### layout-base 1.0.2

- [Official package archive](https://registry.npmjs.org/layout-base/-/layout-base-1.0.2.tgz) · SHA-256 `efea1306903d9d043c42c1e7931b2d97b4f519cff04b1347fa308032a52eebab`
- Registry integrity `sha512-8h2oVEZNktL4BH2JCOI90iD1yXwL6iNW7KcCKT2QZgQJR2vbqDsldCTPRU9NifTCqHZci57XvQQ15YTu+sTYPg==`
- [LICENSE.txt](mermaid-dependencies/layout-base-1.0.2/LICENSE.txt) from `package/LICENSE` · SHA-256 `eabb762d8a95109a39c9be3247325529a5239a7aca327d909c3ccdc41f3a06bf`

### layout-base 2.0.1

- [Official package archive](https://registry.npmjs.org/layout-base/-/layout-base-2.0.1.tgz) · SHA-256 `34165e46d8c4b9d719a592e39a60fa5f7324c21a3edd02733e1116b17013defd`
- Registry integrity `sha512-dp3s92+uNI1hWIpPGH3jK2kxE2lMjdXdr+DH8ynZHpd6PUlH6x6cbuXnoMmiNumznqaNO31xu9e79F0uuZ0JFg==`
- [LICENSE.txt](mermaid-dependencies/layout-base-2.0.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `eabb762d8a95109a39c9be3247325529a5239a7aca327d909c3ccdc41f3a06bf`

### lodash 4.18.1

- [Official package archive](https://registry.npmjs.org/lodash/-/lodash-4.18.1.tgz) · SHA-256 `696942c2a488c9d7428e9ca5f12ccf03b52de01dcdbfe4d4751d392f0491ae16`
- Registry integrity `sha512-dMInicTPVE8d1e5otfwmmjlxkZoUpiVLwyeTdUsi/Caj/gfzzblBcCE5sRHV/AsjuCmxWrte2TNGSYuCeCq+0Q==`
- [LICENSE.txt](mermaid-dependencies/lodash-4.18.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `f71e8ed126b46346494aad5486874cd8f0aafe95092ed67d2e3cb6110f939abc`

### lodash-es 4.18.1

- [Official package archive](https://registry.npmjs.org/lodash-es/-/lodash-es-4.18.1.tgz) · SHA-256 `b0c810e5cd4cd580ed7b18fc71384b9a80c151dc5c85b1729bd656a49e3f16f8`
- Registry integrity `sha512-J8xewKD/Gk22OZbhpOVSwcs60zhd95ESDwezOFuA3/099925PdHJ7OFHNTGtajL3AlZkykD32HykiMo+BIBI8A==`
- [LICENSE.txt](mermaid-dependencies/lodash-es-4.18.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `f71e8ed126b46346494aad5486874cd8f0aafe95092ed67d2e3cb6110f939abc`

### marked 16.4.2

- [Official package archive](https://registry.npmjs.org/marked/-/marked-16.4.2.tgz) · SHA-256 `f8f87a61f0f9668a675309224c55a9bb96c04592bbf757de5de40af7d2dec872`
- Registry integrity `sha512-TI3V8YYWvkVf3KJe1dRkpnjs68JUPyEa5vjKrp1XEEJUAOaQc+Qj+L1qWbPd0SJuAdQkFU0h73sXXqwDYxsiDA==`
- [LICENSE.md](mermaid-dependencies/marked-16.4.2/LICENSE.md) from `package/LICENSE.md` · SHA-256 `8e3a3f82f59a60958f56ca08f445647c32a4733dc7ca6c2c46f6eb898471ab9c`

### mathjax 3.2.2

- [Official package archive](https://registry.npmjs.org/mathjax/-/mathjax-3.2.2.tgz) · SHA-256 `1b9c0a1c44df864e915690558e72adb9cc5203360daefd385084ced3b6c64c09`
- Registry integrity `sha512-Bt+SSVU8eBG27zChVewOicYs7Xsdt40qm4+UpHyX7k0/O9NliPc+x77k1/FEsPsjKPZGJvtRZM1vO+geW0OhGw==`
- [LICENSE.txt](MathJax-Upstream-LICENSE.txt) from `package/LICENSE` · SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`

### mathjax-full 3.2.2

- [Official package archive](https://registry.npmjs.org/mathjax-full/-/mathjax-full-3.2.2.tgz) · SHA-256 `d8f080d2e4bdfb75284aac34d5eff155002eca47798b1d4e4bde31453e653f87`
- Registry integrity `sha512-+LfG9Fik+OuI8SLwsiR02IVdjcnRCy5MufYLi0C3TdMT56L/pjB0alMVGgoWJF8pN9Rc7FESycZB9BMNWIid5w==`
- [LICENSE.txt](MathJax-Upstream-LICENSE.txt) from `package/LICENSE` · SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`

### mermaid 12.4.1

- [Official package archive](https://registry.npmjs.org/mermaid/-/mermaid-12.4.1.tgz) · SHA-256 `451500a73f3f24f6c973ba489dd12cdefa393511d14c3425037b5ba022a34dd6`
- Registry integrity `sha512-8uCLCSeow+N6CrNzAB54lbNFipC1DOPXZeOTeSlfvJaNUohg0A9eebmJNxs4Ik/OyEDqmF2thvyCzkwkmNnTtg==`
- [LICENSE.txt](mermaid-dependencies/mermaid-12.4.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `ec9fb67dcb25eccc416ed56e1aab819222c805a2a4bfe4cb19e7556bf2ffde80`

### mj-context-menu 0.6.1

- [Official package archive](https://registry.npmjs.org/mj-context-menu/-/mj-context-menu-0.6.1.tgz) · SHA-256 `60cad298c944909f8c424e69dadca8a028d0aa4e8606eebfae37bc82eea8af6d`
- Registry integrity `sha512-7NO5s6n10TIV96d4g2uDpG7ZDpIhMh0QNfGdJw/W47JswFcosz457wqz/b5sAKvl12sxINGFCn80NZHKwxQEXA==`
- [Apache-2.0.txt](mathjax-dependencies/mj-context-menu-0.6.1/Apache-2.0.txt) from `retained upstream notice / Apache license` · SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`
- [UPSTREAM-NOTICE.txt](mathjax-dependencies/mj-context-menu-0.6.1/UPSTREAM-NOTICE.txt) from `retained upstream notice / Apache license` · SHA-256 `251cca251e91daa52b471d2336de272c693a0b4db859a7cc4ca81a4e9d8c57d3`

### path-data-parser 0.1.0

- [Official package archive](https://registry.npmjs.org/path-data-parser/-/path-data-parser-0.1.0.tgz) · SHA-256 `09be555fc313a8e831b55d4cc727699655f5c224fde2d8062f3f52bc9386d3b0`
- Registry integrity `sha512-NOnmBpt5Y2RWbuv0LMzsayp3lVylAHLPUTut412ZA3l+C4uw4ZVkQbjShYCQ8TCpUMdPapr4YjUqLYD6v68j+w==`
- [LICENSE.txt](mermaid-dependencies/path-data-parser-0.1.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `e9754a00aebde654e80f40bcf41dab667d6a41dfbbd2912bcf14fb07d468bf71`

### points-on-curve 0.2.0

- [Official package archive](https://registry.npmjs.org/points-on-curve/-/points-on-curve-0.2.0.tgz) · SHA-256 `adc00f4d5ae800c315aea316822fb6f8dd4529f76107facbdccf356372e5ddbf`
- Registry integrity `sha512-0mYKnYYe9ZcqMCWhUjItv/oHjvgEsfKvnUTg8sAtnHr3GVy7rGkXCb6d5cSyqrWqL4k81b9CPg3urd+T7aop3A==`
- [LICENSE.txt](mermaid-dependencies/points-on-curve-0.2.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `e9754a00aebde654e80f40bcf41dab667d6a41dfbbd2912bcf14fb07d468bf71`

### points-on-path 0.2.1

- [Official package archive](https://registry.npmjs.org/points-on-path/-/points-on-path-0.2.1.tgz) · SHA-256 `eb57ddbb156d4e73cbc8d9416e1b666ace0d8abf9dc783f8c934ab63dbae6e44`
- Registry integrity `sha512-25ClnWWuw7JbWZcgqY/gJ4FQWadKxGWk+3kR/7kD0tCaDtPPMj7oHu2ToLaVhfpnHrZzYby2w6tUA0eOIuUg8g==`
- [LICENSE.txt](mermaid-dependencies/points-on-path-0.2.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `b6fc1f7f1d96a48bc97176f3dcef959e364c5c17ba44167511de421500a86c6c`

### robust-predicates 3.0.3

- [Official package archive](https://registry.npmjs.org/robust-predicates/-/robust-predicates-3.0.3.tgz) · SHA-256 `54952e6a8c9e69e404f9be09bfb92a68482cf77702283399a44a689d67ba661c`
- Registry integrity `sha512-NS3levdsRIUOmiJ8FZWCP7LG3QpJyrs/TE0Zpf1yvZu8cAJJ6QMW92H1c7kWpdIHo8RvmLxN/o2JXTKHp74lUA==`
- [LICENSE.txt](mermaid-dependencies/robust-predicates-3.0.3/LICENSE.txt) from `package/LICENSE` · SHA-256 `88d9b4eb60579c191ec391ca04c16130572d7eedc4a86daa58bf28c6e14c9bcd`

### roughjs 4.6.6

- [Official package archive](https://registry.npmjs.org/roughjs/-/roughjs-4.6.6.tgz) · SHA-256 `373873b2c3f1b7ddba878525c774816057c5818029780c7fba081f06018ba78c`
- Registry integrity `sha512-ZUz/69+SYpFN/g/lUlo2FXcIjRkSu3nDarreVdGGndHEBJ6cXPdKguS8JGxwj5HA5xIbVKSmLgr5b3AWxtRfvQ==`
- [LICENSE.txt](mermaid-dependencies/roughjs-4.6.6/LICENSE.txt) from `package/LICENSE` · SHA-256 `dca9a392272606ac748ac0976a2a1133f14eef841c27beaa51a844d53c56a09d`

### speech-rule-engine 4.0.6

- [Official package archive](https://registry.npmjs.org/speech-rule-engine/-/speech-rule-engine-4.0.6.tgz) · SHA-256 `a8ca04e68178cd934ac57866c30af78c246fcba448ef590071398ac6486e0846`
- Registry integrity `sha512-Hqa4ywf7d3lX2YsnnE8BeEdqFyaTwPSyyVhVGWZlQw4XVh0NCijyVsMZD3I9HsG5JBuDXyRaMVVNZcGJlKbZxA==`
- [LICENSE.txt](mathjax-dependencies/speech-rule-engine-4.0.6/LICENSE.txt) from `package/LICENSE` · SHA-256 `0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594`

### stylis 4.4.0

- [Official package archive](https://registry.npmjs.org/stylis/-/stylis-4.4.0.tgz) · SHA-256 `95a1c7a5b16c5e7ce8898c1d7d9414255a3b26fd96b7b0cee4c863011df67f0c`
- Registry integrity `sha512-5Z9ZpRzfuH6l/UAvCPAPUo3665Nk2wLaZU3x+TLHKVzIz33+sbJqbtrYoC3KD4/uVOr2Zp+L0LySezP9OHV9yA==`
- [LICENSE.txt](mermaid-dependencies/stylis-4.4.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `88c579c6ee44b41137a21321190d177982e5b17d4fa1b83a4a2e3ea325a8fc9a`

### ts-dedent 2.3.0

- [Official package archive](https://registry.npmjs.org/ts-dedent/-/ts-dedent-2.3.0.tgz) · SHA-256 `65d54d1418fd6fe57e6da83806423c25897a0d09ac906c109ea2d1327fd5acf8`
- Registry integrity `sha512-JfJeIHke7y2egdGGgRAvpCwYFUsHlM2gPcrVOxFkznt/4uzQ7HFmvE63iFHVLBJNDuyDOQgijDK/tXH/f6Msjg==`
- [LICENSE.txt](mermaid-dependencies/ts-dedent-2.3.0/LICENSE.txt) from `package/LICENSE` · SHA-256 `eff13095d9d762c3bd9dda74370c81e2130c28f2691bc455603abf973bac25b9`

### vscode-jsonrpc 9.0.3

- [Official package archive](https://registry.npmjs.org/vscode-jsonrpc/-/vscode-jsonrpc-9.0.3.tgz) · SHA-256 `282d3d574a565ab9bea0af6518eadac91221dfd0cd55cfd308662b816a7920a7`
- Registry integrity `sha512-qETYf9PCl1lVfwR+oBmMfc4vP2nqLNA35ABxorw3j06+xlKRgDVxbLgKm4Y/xPL0YWdeDjLoI4ImICIT3nB0zQ==`
- [License.txt](mermaid-dependencies/vscode-jsonrpc-9.0.3/License.txt) from `package/License.txt` · SHA-256 `ec9ee83580841e8eb687aca9867f221503809ba6426c7f876ede17d91b9fcfd0`

### vscode-languageserver-protocol 3.18.4

- [Official package archive](https://registry.npmjs.org/vscode-languageserver-protocol/-/vscode-languageserver-protocol-3.18.4.tgz) · SHA-256 `76ff8f83f7f1bac53e351cd30740ff75610277b65b4043141d359660d88f0dcd`
- Registry integrity `sha512-CCXbyr99dafRJzJH/0Ryk7ly5T8XPmSR0//OuF2w4m+9JiOin7zcAT5iET8GRE7Z9taFBejb3GbM0a0mbjdbrg==`
- [License.txt](mermaid-dependencies/vscode-languageserver-protocol-3.18.4/License.txt) from `package/License.txt` · SHA-256 `ec9ee83580841e8eb687aca9867f221503809ba6426c7f876ede17d91b9fcfd0`

### vscode-languageserver-textdocument 1.0.15

- [Official package archive](https://registry.npmjs.org/vscode-languageserver-textdocument/-/vscode-languageserver-textdocument-1.0.15.tgz) · SHA-256 `2a133b20d5c5b1ff6d8627c628807c28d771b8741c8c6fca2aef3dd77cac669c`
- Registry integrity `sha512-Gsfr9S8LU3S6885cS+NaleasJ0n3V5y/SOTqHCifQiXWFw3G9w9/YItDfwHrlCz+dSZWWZ8ilYVMcJe7Sz7Sxw==`
- [License.txt](mermaid-dependencies/vscode-languageserver-textdocument-1.0.15/License.txt) from `package/License.txt` · SHA-256 `ec9ee83580841e8eb687aca9867f221503809ba6426c7f876ede17d91b9fcfd0`

### vscode-languageserver-types 3.18.4

- [Official package archive](https://registry.npmjs.org/vscode-languageserver-types/-/vscode-languageserver-types-3.18.4.tgz) · SHA-256 `83c119b73d1895194087e9376d0916161b5550c210e9e892b65a3e04a43ea68e`
- Registry integrity `sha512-nQsacoiijvl0fRf2q28uFDrAVwRhdCa3QveiF7/CX0r18mLR5FU/1WskSsCKOjmEbtteKUnY8x8Yzxop+k0zwg==`
- [License.txt](mermaid-dependencies/vscode-languageserver-types-3.18.4/License.txt) from `package/License.txt` · SHA-256 `ec9ee83580841e8eb687aca9867f221503809ba6426c7f876ede17d91b9fcfd0`

### web-worker 1.4.1

- [Official package archive](https://registry.npmjs.org/web-worker/-/web-worker-1.4.1.tgz) · SHA-256 `2428aa784a2353191525dfcd079eeb8aef3a179dc285ff6274908d51d41017c0`
- Registry integrity `sha512-bEYkHEaeUTjiWscVoW7UBLmAV1S9v0AELr9+3B94Ps1G6E5N/jmSth1e5RZoWbLZWqkI/eyb7KT3sto0ugRpLg==`
- [LICENSE.txt](mermaid-dependencies/web-worker-1.4.1/LICENSE.txt) from `package/LICENSE` · SHA-256 `43070e2d4e532684de521b885f385d0841030efa2b1a20bafb76133a5e1379c1`

The original mj-context-menu notice and attribution come from its
[release source](https://raw.githubusercontent.com/zorkow/context-menu/8ddd26a41f834cd23b9bb20737dfae5fa9b05eb4/ts/abstract_entry.ts).
