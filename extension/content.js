(()=>{var Xt=t=>new Promise(e=>setTimeout(e,t)),et=null;async function te(t){if(!t&&et&&et.exp>Date.now())return et.token;let e=await fetch("/api/auth/session",{credentials:"include"}).then(n=>n.json());if(!e||!e.accessToken)throw new Error("Could not read session token (are you logged in?)");return et={token:e.accessToken,exp:Date.now()+300*1e3},e.accessToken}async function nt(t,{retries:e=4}={}){let n=800;for(let a=0;;a++){let r=await te(a>0&&a%2===0),s=await fetch(t,{credentials:"include",headers:{Authorization:`Bearer ${r}`}});if(s.ok)return s.json();if((s.status===429||s.status>=500||s.status===401)&&a<e){let p=parseFloat(s.headers.get("retry-after"));await Xt(Number.isFinite(p)?p*1e3:n),n*=2;continue}let c=new Error(`API ${s.status} for ${t.split("?")[0]}`);throw c.status=s.status,c}}function O(t=location.pathname){let e=t.match(/\/c\/([0-9a-f-]{20,})/i);return e?e[1]:null}function dt(t){return nt(`/backend-api/conversation/${t}`)}async function Et(t){let e=[],a=0,r=1/0;for(;a<r;){let s=await nt(`/backend-api/conversations?offset=${a}&limit=100&order=updated`),c=s.items||[];r=typeof s.total=="number"?s.total:c.length<100?a+c.length:1/0;for(let p of c)e.push({id:p.id,title:p.title||"Untitled",update_time:typeof p.update_time=="number"?p.update_time*1e3:Date.parse(p.update_time)||0});if(t&&t(e.length,Number.isFinite(r)?r:null),!c.length)break;a+=c.length}return e}var Lt={quickFormat:"md",mdImages:"placeholder",timestamps:!0,reasoning:!1,tools:!1,versions:!1,rangeMode:"all",rangeFrom:1,rangeTo:"",rangeLast:50,useFolder:!1,sidebarButtons:!0,autoBackup:!1,bulkFormats:["md"],bulkImages:!1,bulkSkipUnchanged:!0,panelOpen:!0},j={...Lt},ee=new Set;async function Ft(){let t=(await chrome.storage.local.get("settings")).settings||{};return j={...Lt,...t},j}function C(){return j}async function K(t){j={...j,...t},await chrome.storage.local.set({settings:j}),ee.forEach(e=>e(j))}function ut(t=j){return{reasoning:t.reasoning,tools:t.tools,versions:t.versions}}function Mt(t=j){return{mode:t.rangeMode,from:t.rangeFrom,to:t.rangeTo,last:t.rangeLast}}async function pt(){return(await chrome.storage.local.get("exportLog")).exportLog||{}}async function _t(t){let e=await pt();for(let[n,a]of t)e[n]=a;await chrome.storage.local.set({exportLog:e})}function P(t){return(t||"chatgpt-chat").replace(/[^\p{L}\p{N} _.-]+/gu,"").replace(/\s+/g," ").trim().slice(0,80)||"chatgpt-chat"}function N(t,e){let n=document.createElement("a");n.href=URL.createObjectURL(t),n.download=e,document.body.appendChild(n),n.click(),setTimeout(()=>{URL.revokeObjectURL(n.href),n.remove()},4e3)}var ne="cgpt-exporter",V="kv";function jt(){return new Promise((t,e)=>{let n=indexedDB.open(ne,1);n.onupgradeneeded=()=>n.result.createObjectStore(V),n.onsuccess=()=>t(n.result),n.onerror=()=>e(n.error)})}async function ae(t){let e=await jt();return new Promise(n=>{let a=e.transaction(V).objectStore(V).get(t);a.onsuccess=()=>n(a.result),a.onerror=()=>n(void 0)})}async function oe(t,e){let n=await jt();return new Promise((a,r)=>{let s=n.transaction(V,"readwrite");s.objectStore(V).put(e,t),s.oncomplete=a,s.onerror=()=>r(s.error)})}var q=null;async function H(){if(q)return q;try{q=await ae("folder")||null}catch{q=null}return q}function ft(){return typeof window.showDirectoryPicker=="function"}async function At(){if(!ft())throw new Error("This browser cannot save to folders");let t=await window.showDirectoryPicker({id:"cgpt-exporter",mode:"readwrite"});return q=t,await oe("folder",t),t}async function mt(t=!0){if(!C().useFolder)return!1;let e=await H();if(!e)return!1;let n=await e.queryPermission({mode:"readwrite"});if(n==="prompt"&&t)try{n=await e.requestPermission({mode:"readwrite"})}catch{}return n==="granted"}async function R(){if(!C().useFolder)return null;let t=await H();return t&&await t.queryPermission({mode:"readwrite"})==="granted"?t:null}async function at(t,e,n){let a=e.split("/").filter(Boolean),r=t;for(let p of a.slice(0,-1))r=await r.getDirectoryHandle(p,{create:!0});let c=await(await r.getFileHandle(a[a.length-1],{create:!0})).createWritable();await c.write(n),await c.close()}async function Bt(t,e){let n=await R();if(n)try{return await at(n,t,e),"folder"}catch(a){console.warn("[exporter] folder write failed, downloading instead",a)}return N(e,t.split("/").pop()),"download"}function ot(t){return(t||"").replace(/\ue200[^\ue201]*\ue201/g,"").replace(/【[^】]*】/g,"").replace(/[\ue200-\ue2ff]/g,"").trim()}var re=new Set(["user_editable_context","model_editable_context","system_error"]);function rt(t){return Array.isArray(t.parts)?t.parts:typeof t.text=="string"?[t.text]:typeof t.result=="string"?[t.result]:[]}function se(t){return!t||!t.content?"":rt(t.content).filter(e=>typeof e=="string").map(ot).join(`

`).trim()}function gt(t,e={}){let n={reasoning:!1,tools:!1,versions:!1,...e},a=t.mapping||{},r=[],s=t.current_node;for(;s&&a[s];)r.push(a[s]),s=a[s].parent;r.reverse();let c=[],p=(f,m,h)=>{if(!h.length)return;let g=c[c.length-1];g&&g.role===f&&f==="assistant"?g.blocks.push(...h):c.push({role:f,time:m,blocks:h})};for(let f of r){let m=f.message;if(!m||!m.content)continue;let h=m.author&&m.author.role,g=m.content,x=g.content_type,v=m.create_time?m.create_time*1e3:null;if(h==="system"||re.has(x))continue;let k=m.metadata&&m.metadata.is_visually_hidden_from_conversation;if(x==="thoughts"||x==="reasoning_recap"){if(!n.reasoning)continue;let i="";x==="thoughts"&&Array.isArray(g.thoughts)?i=g.thoughts.map(l=>[l.summary?`**${l.summary}**`:"",l.content||""].filter(Boolean).join(`
`)).join(`

`):typeof g.content=="string"&&(i=g.content),i=ot(i),i&&p("assistant",v,[{type:"reasoning",text:i}]);continue}let L=m.recipient&&m.recipient!=="all";if(L||h==="tool"||x==="execution_output"||x==="tether_browsing_display"||x==="tether_quote"){let i=[];for(let l of rt(g))l&&typeof l=="object"&&l.content_type==="image_asset_pointer"&&l.asset_pointer&&i.push({type:"image",key:l.asset_pointer});if(n.tools&&!k){let l=rt(g).filter(b=>typeof b=="string").join(`
`).trim();if(l){let b=L?`Tool call \u2192 ${m.recipient}`:`Tool result${m.author&&m.author.name?` (${m.author.name})`:""}`;i.unshift({type:"tool",title:b,text:l.length>2e4?l.slice(0,2e4)+`
\u2026 (truncated)`:l})}}p("assistant",v,i);continue}if(k)continue;let u=[];for(let i of rt(g))if(typeof i=="string"){let l=x==="code"?"```\n"+i+"\n```":ot(i);l&&u.push({type:"text",text:l})}else if(i&&i.content_type==="image_asset_pointer"&&i.asset_pointer)u.push({type:"image",key:i.asset_pointer});else if(i&&typeof i.text=="string"){let l=ot(i.text);l&&u.push({type:"text",text:l})}if(n.versions&&f.parent&&a[f.parent]&&(a[f.parent].children||[]).length>1){let i=a[f.parent].children.filter(l=>l!==f.id).map(l=>se(a[l]&&a[l].message)).filter(Boolean);i.length&&u.push({type:"versions",items:i})}p(h==="user"?"user":"assistant",v,u)}return c.forEach((f,m)=>{f.n=m+1}),{id:t.conversation_id||t.id,title:t.title||"ChatGPT chat",update_time:t.update_time?t.update_time*1e3:null,messages:c}}function Dt(t,e){if(!e||e.mode==="all")return t;let n=t.messages;if(e.mode==="range"){let a=Math.max(1,+e.from||1),r=+e.to||1/0;n=n.filter(s=>s.n>=a&&s.n<=r)}else e.mode==="last"&&(n=n.slice(-Math.max(1,+e.last||1)));return{...t,messages:n}}function Z(t){return[...new Set(t.messages.flatMap(e=>e.blocks.filter(n=>n.type==="image").map(n=>n.key)))]}function ie(t){let e=atob(t),n=new Uint8Array(e.length);for(let a=0;a<e.length;a++)n[a]=e.charCodeAt(a);return n}async function le(t,e){let n=t.replace(/^[a-z-]+:\/\//i,""),a=[`/backend-api/files/download/${n}?conversation_id=${e}&inline=false`,`/backend-api/files/${n}/download`];for(let r of a)try{let s=await nt(r,{retries:1});if(s&&s.download_url)return new URL(s.download_url,location.origin).href}catch{}throw new Error("no download url")}async function ce(t){if(new URL(t).origin===location.origin){let n=await fetch(t,{credentials:"include"});if(!n.ok)throw new Error("img "+n.status);return n.blob()}let e=await chrome.runtime.sendMessage({type:"fetch-binary",url:t});if(!e||!e.ok)throw new Error(e&&e.error||"background fetch failed");return new Blob([ie(e.b64)],{type:e.mime||"application/octet-stream"})}async function de(t){let e=await createImageBitmap(t),n=e.width,a=e.height,r=t.type;if(!/^image\/(png|jpeg|gif)$/.test(r)){let c=new OffscreenCanvas(n,a);c.getContext("2d").drawImage(e,0,0),t=await c.convertToBlob({type:"image/png"}),r="image/png"}e.close&&e.close();let s=new Uint8Array(await t.arrayBuffer());return{mime:r,bytes:s,width:n,height:a}}function ue(t,e){let n="";for(let r=0;r<t.length;r+=32768)n+=String.fromCharCode.apply(null,t.subarray(r,r+32768));return`data:${e};base64,${btoa(n)}`}async function ht(t,e){let n=Z(t),a={},r=0,s=0;async function c(){for(;s<n.length;){let p=n[s++];try{let f=await le(p,t.id),m=await de(await ce(f));m.dataUrl=ue(m.bytes,m.mime),a[p]=m}catch(f){a[p]=null,console.warn("[exporter] image failed",p,f)}e&&e(++r,n.length)}}return await Promise.all(Array.from({length:Math.min(6,n.length)},c)),a}function It(t){return t==="image/jpeg"?"jpg":t==="image/gif"?"gif":"png"}function pe(t){return t==="user"?"\u{1F9D1} You":"\u{1F916} ChatGPT"}function fe(t){return t.split(`
`).map(e=>"> "+e).join(`
`)}function bt(t,e={},{imgMode:n="placeholder",timestamps:a=!0,imgDir:r="images"}={}){let s={},c={},p=0,f=g=>{let x=e[g];return!x||n==="placeholder"?"*[image]*":n==="embed"?`![image](${x.dataUrl})`:(c[g]||(c[g]=`${r}/${P(t.title).slice(0,40)}-${++p}.${It(x.mime)}`,s[c[g]]=x.bytes),`![image](${encodeURI(c[g])})`)},m=`# ${t.title}

- Source: ${t.url||""}
- Exported: ${new Date().toLocaleString()}
- Messages: ${t.messages.length}

---

`,h=t.messages.map(g=>{let x=a&&g.time?` \xB7 ${new Date(g.time).toLocaleString()}`:"",v=g.blocks.map(k=>{switch(k.type){case"image":return f(k.key);case"reasoning":return`> \u{1F4AD} **Reasoning**
>
${fe(k.text)}`;case"tool":return`<details><summary>\u{1F527} ${k.title}</summary>

\`\`\`
${k.text.replace(/```/g,"``\u200B`")}
\`\`\`

</details>`;case"versions":return`<details><summary>\u270F\uFE0F ${k.items.length} other version(s) of this message</summary>

${k.items.map((L,u)=>`**Version ${u+1}:**

${L}`).join(`

---

`)}

</details>`;default:return k.text}});return`## ${pe(g.role)} \xB7 #${g.n}${x}

${v.join(`

`)}
`}).join(`
---

`);return{md:m+h,files:s}}var me={};function B(t){return me[t]||=import(chrome.runtime.getURL(t))}var Q={md:{label:"Markdown",ext:"md",dir:"Markdown"},pdf:{label:"PDF",ext:"pdf",dir:"PDF"},docx:{label:"Word",ext:"docx",dir:"Word"},html:{label:"HTML",ext:"html",dir:"HTML"},json:{label:"JSON",ext:"json",dir:"JSON"}};function ge(t,e){return t==="html"||t==="docx"||t==="pdf"?!0:t==="md"?e.mdImages!=="placeholder":!1}async function Ot(t,{withImages:e,useRange:n=!0,onStatus:a}={}){let r=C();a&&a("Downloading conversation\u2026");let s=await dt(t),c=gt(s,ut(r));if(c.id=t,c.url=`${location.origin}/c/${t}`,n&&(c=Dt(c,Mt(r))),!c.messages.length)throw new Error("No messages in the chosen range");let p={};return e&&Z(c).length&&(p=await ht(c,(f,m)=>a&&a(`Downloading images ${f}/${m}\u2026`))),{raw:s,conv:c,images:p}}var Pt=t=>Object.fromEntries(Object.entries(t).map(([e,n])=>[e,n?n.dataUrl:null]));async function zt(t,{raw:e,conv:n,images:a},{base:r,imgDir:s="images"}={}){let c=C();if(t==="json")return[{path:`${r}.json`,data:new Blob([JSON.stringify(e,null,2)],{type:"application/json"})}];if(t==="md"){let{md:p,files:f}=bt(n,a,{imgMode:c.mdImages,timestamps:c.timestamps,imgDir:s});return[{path:`${r}.md`,data:new Blob([p],{type:"text/markdown;charset=utf-8"})},...Object.entries(f).map(([m,h])=>({path:m,data:h}))]}if(t==="html"){let{buildHtml:p}=await B("html-export.js"),f=p({title:n.title,url:n.url,exported:Date.now(),timestamps:c.timestamps,messages:n.messages,images:Pt(a)});return[{path:`${r}.html`,data:new Blob([f],{type:"text/html;charset=utf-8"})}]}if(t==="docx"){let{buildDocx:p}=await B("docx-builder.js");return[{path:`${r}.docx`,data:await p(n,a,{timestamps:c.timestamps})}]}throw new Error("Unknown format "+t)}var wt=t=>t instanceof Blob?t:new Blob([t]);async function st(t,e,{onStatus:n}={}){let a=C();e==="docx"&&B("docx-builder.js"),e==="html"&&B("html-export.js");let r=await Ot(t,{withImages:ge(e,a),useRange:e!=="json",onStatus:n});if(e==="pdf"){n&&n("Preparing PDF\u2026");let f="pdfjob_"+Date.now();return await chrome.storage.local.set({[f]:{title:r.conv.title,url:r.conv.url,exported:Date.now(),timestamps:a.timestamps,messages:r.conv.messages,images:Pt(r.images)}}),await chrome.runtime.sendMessage({type:"open-export",key:f}),"\u2705 PDF opened in a new tab \u2192 Save as PDF"}n&&n(`Building ${Q[e].label}\u2026`);let s=P(r.conv.title),c=await zt(e,r,{base:s}),p;if(c.length===1)p=await Bt(c[0].path,wt(c[0].data));else{let f=await R();if(f){for(let m of c)await at(f,m.path,wt(m.data));p="folder"}else{let{makeZip:m}=await B("zip.js"),h={};for(let g of c)h[g.path]=g.data instanceof Blob?new Uint8Array(await g.data.arrayBuffer()):g.data;N(m(h),s+".zip"),p="download"}}return`\u2705 ${Q[e].label} ${p==="folder"?"saved to your folder":"downloaded"} (${r.conv.messages.length} messages)`}async function Ut(t,{onStatus:e}={}){let n=C(),a=0,r=(async()=>{let{conv:s}=await Ot(t,{withImages:!1,onStatus:e});return a=s.messages.length,bt(s,{},{imgMode:"placeholder",timestamps:n.timestamps}).md})();try{await navigator.clipboard.write([new ClipboardItem({"text/plain":r.then(s=>new Blob([s],{type:"text/plain"}))})])}catch{let c=await r,p=document.createElement("textarea");p.value=c,p.style.cssText="position:fixed;left:-9999px;top:0",document.body.appendChild(p),p.select();let f=document.execCommand("copy");if(p.remove(),!f)throw new Error("Clipboard blocked by the browser \u2014 click the page and try again")}return await r,`\u2705 Copied ${a} messages as Markdown`}async function qt(t,e,{withImages:n,onProgress:a,isCancelled:r}={}){let s=C(),p=`ChatGPT export ${new Date().toISOString().slice(0,16).replace("T"," ").replace(":","-")}`,f=await R(),m={},h=[];e.includes("docx")&&B("docx-builder.js"),e.includes("html")&&B("html-export.js");let g=n&&e.some(u=>u!=="json"),x=0,v=0,k=[];async function L(){for(;v<t.length;){if(r&&r())return;let u=t[v++];try{let i=await dt(u.id),l=gt(i,ut(s));l.id=u.id,l.url=`${location.origin}/c/${u.id}`;let b=g&&Z(l).length?await ht(l):{},w=`${P(l.title||u.title)}-${u.id.slice(0,6)}`;for(let y of e){let T=await zt(y,{raw:i,conv:l,images:b},{base:w,imgDir:"images"});for(let S of T){let F=`${p}/${Q[y].dir}/${S.path}`;f?await at(f,F,wt(S.data)):m[F]=S.data instanceof Blob?new Uint8Array(await S.data.arrayBuffer()):S.data}}k.push([u.id,u.update_time||Date.now()])}catch(i){console.warn("[exporter] bulk failed for",u.id,i),h.push(`${u.title}: ${i.message}`)}a&&a(++x,t.length)}}if(await Promise.all(Array.from({length:Math.min(3,t.length)},L)),k.length&&await _t(k),!f&&Object.keys(m).length){h.length&&(m[`${p}/errors.txt`]=h.join(`
`));let{makeZip:u}=await B("zip.js");N(u(m),`${p}.zip`)}return{ok:k.length,failed:h.length,where:f?"folder":"zip",cancelled:r&&r()}}async function Nt(t){let e=await pt();return t.filter(n=>!(e[n.id]&&n.update_time&&e[n.id]>=n.update_time))}var yt=(t,e=document)=>e.querySelector(t),it=(t,e=document)=>Array.from(e.querySelectorAll(t)),Ht=t=>new Promise(e=>setTimeout(e,t));function Rt({setStatus:t,onState:e,save:n}){function a(u,i={list:[]}){if(u.nodeType===3)return u.nodeValue.replace(/\s+/g," ");if(u.nodeType!==1)return"";let l=u,b=l.tagName.toLowerCase();if(["button","svg","style","script"].includes(b))return"";let w=()=>Array.from(l.childNodes).map(y=>a(y,i)).join("");switch(b){case"pre":{let y=yt("code",l)||l;return`

\`\`\`${((y.className||"").match(/language-([\w+#-]+)/)||[])[1]||""}
${y.innerText.replace(/\n$/,"")}
\`\`\`

`}case"code":return"`"+l.innerText+"`";case"p":return`

`+w().trim()+`

`;case"br":return`  
`;case"hr":return`

---

`;case"h1":case"h2":case"h3":case"h4":case"h5":case"h6":return`

`+"#".repeat(+b[1])+" "+w().trim()+`

`;case"strong":case"b":return"**"+w()+"**";case"em":case"i":return"*"+w()+"*";case"del":case"s":return"~~"+w()+"~~";case"a":return`[${w()}](${l.getAttribute("href")||""})`;case"img":return`![${l.alt||"image"}](${l.src})`;case"blockquote":return`

`+w().trim().split(`
`).map(y=>"> "+y).join(`
`)+`

`;case"ul":case"ol":{i.list.push({type:b,i:0});let y=w();return i.list.pop(),`
`+y+(i.list.length?"":`
`)}case"li":{let y=i.list[i.list.length-1]||{type:"ul",i:0};y.i++;let T="  ".repeat(Math.max(0,i.list.length-1)),S=y.type==="ol"?`${y.i}. `:"- ";return T+S+w().trim().replace(/\n{2,}/g,`
`)+`
`}case"table":{let y=it("tr",l).map(F=>it("th,td",F).map(A=>A.innerText.trim().replace(/\|/g,"\\|").replace(/\n/g," ")));if(!y.length)return"";let T=Math.max(...y.map(F=>F.length)),S=F=>"| "+Array.from({length:T},(A,_)=>F[_]||"").join(" | ")+" |";return`

`+[S(y[0]),"|"+" --- |".repeat(T),...y.slice(1).map(S)].join(`
`)+`

`}default:return w()}}function r(u){let i=u.getAttribute("data-message-author-role"),l;if(i==="user")l=u.innerText.trim();else{let b=yt(".markdown",u)||u;l=a(b).replace(/\n{3,}/g,`

`).trim()}return{role:i,body:l}}let s=new Map,c=null,p=0;function f(){it("[data-message-author-role]").forEach((i,l)=>{let b=i.getAttribute("data-message-id")||`idx-${l}-${i.innerText.slice(0,40)}`,{role:w,body:y}=r(i);if(!y)return;let T=s.get(b),S=T?T.order:m(i);(!T||y.length>T.body.length)&&s.set(b,{role:w,body:y,order:S})}),t(`Captured ${s.size} messages`)}function m(u){let i=it("[data-message-author-role]"),l=i.indexOf(u);for(let b=l-1;b>=0;b--){let w=i[b].getAttribute("data-message-id");if(w&&s.has(w))return s.get(w).order+.001*(l-b)}for(let b=l+1;b<i.length;b++){let w=i[b].getAttribute("data-message-id");if(w&&s.has(w))return s.get(w).order-.001*(b-l)}return++p}function h(){if(c)return;f();let u;c=new MutationObserver(()=>{clearTimeout(u),u=setTimeout(f,300)}),c.observe(document.body,{childList:!0,subtree:!0,characterData:!0}),window.addEventListener("scroll",f,!0),e(!0)}function g(){c&&c.disconnect(),c=null,window.removeEventListener("scroll",f,!0),e(!1)}function x(){let i=yt("[data-message-author-role]");for(;i&&i!==document.body;){let l=getComputedStyle(i);if(/(auto|scroll)/.test(l.overflowY)&&i.scrollHeight>i.clientHeight)return i;i=i.parentElement}return document.scrollingElement}async function v(){h();let u=x();t("Scrolling to top\u2026");let i=-1,l=0;for(;l<4;)u.scrollTop=0,await Ht(700),f(),u.scrollHeight===i?l++:(l=0,i=u.scrollHeight);for(t("Scrolling down & capturing\u2026");u.scrollTop+u.clientHeight<u.scrollHeight-5;)u.scrollTop+=Math.max(300,u.clientHeight*.7),await Ht(350),f();f(),t(`\u2705 Auto-scroll done: ${s.size} messages. Click Save.`)}function k(){if(f(),!s.size){t("Nothing captured yet.");return}let u=[...s.values()].sort((w,y)=>w.order-y.order),i=(document.title||"ChatGPT chat").replace(/\s*[-|]\s*ChatGPT\s*$/i,""),l=`# ${i}

- Source: ${location.href}
- Exported: ${new Date().toLocaleString()}
- Messages: ${u.length}
- Method: Scroll capture

---

`,b=u.map(w=>`## ${w.role==="user"?"\u{1F9D1} You":"\u{1F916} ChatGPT"}

${w.body}
`).join(`
---

`);n(l+b,i),t(`\u2705 Saved ${u.length} messages`)}function L(){s.clear(),p=0,t("Cleared")}return{start:h,stop:g,auto:v,save:k,clear:L,get active(){return!!c},reset(){s.clear(),p=0,g()}}}var D="cgx-side-btn",W=null,xt=null;function he(){if(document.getElementById("cgx-side-style"))return;let t=document.createElement("style");t.id="cgx-side-style",t.textContent=`
    .${D}{position:absolute;right:38px;top:50%;transform:translateY(-50%);display:none;z-index:20;
      background:#10a37f;color:#fff;border-radius:6px;padding:0 6px;font:600 12px/20px system-ui,sans-serif;cursor:pointer;
      box-shadow:0 1px 4px rgba(0,0,0,.3)}
    .${D}:hover{background:#0d8a6b}
    a:hover > .${D}, a:focus-within > .${D}{display:block}
    .${D}.busy{display:block;background:#555}`,document.head.appendChild(t)}function be(t){if(t.querySelector(":scope > ."+D))return;let e=O(t.getAttribute("href")||"");if(!e)return;getComputedStyle(t).position==="static"&&(t.style.position="relative");let n=document.createElement("span");n.className=D,n.textContent="\u2B07",n.title="Export this chat";let a=r=>{r.preventDefault(),r.stopPropagation(),r.stopImmediatePropagation()};["pointerdown","mousedown","pointerup","mouseup"].forEach(r=>n.addEventListener(r,a,!0)),n.addEventListener("click",async r=>{if(a(r),!(n.classList.contains("busy")||!xt)){n.classList.add("busy"),n.textContent="\u2026";try{await xt(e),n.textContent="\u2713"}catch{n.textContent="\u2715"}setTimeout(()=>{n.classList.remove("busy"),n.textContent="\u2B07"},1500)}},!0),t.appendChild(n)}function Wt(){document.querySelectorAll('nav a[href*="/c/"], aside a[href*="/c/"], #history a[href*="/c/"]').forEach(be)}function Gt(t){if(xt=t,he(),Wt(),W)return;let e;W=new MutationObserver(()=>{clearTimeout(e),e=setTimeout(Wt,250)}),W.observe(document.body,{childList:!0,subtree:!0})}function Jt(){W&&W.disconnect(),W=null,document.querySelectorAll("."+D).forEach(t=>t.remove())}var G=null,$t=null,lt=null,kt=null;function vt(){let t=document.querySelectorAll("[data-message-author-role]"),e=t[t.length-1];return`${t.length}:${e?e.textContent.length:0}`}function we(){return!!document.querySelector('[data-testid="stop-button"], button[aria-label*="Stop" i]')}function Yt(t){G||(kt=O(),lt=vt(),G=new MutationObserver(()=>{clearTimeout($t),$t=setTimeout(async()=>{let e=O();if(!e)return;if(e!==kt){kt=e,lt=vt();return}if(we())return;let n=vt();if(n!==lt){lt=n;try{await t(e)}catch(a){console.warn("[exporter] auto-backup failed",a)}}},4e3)}),G.observe(document.body,{childList:!0,subtree:!0,characterData:!0}))}function Kt(){G&&G.disconnect(),G=null,clearTimeout($t)}(async function(){if(window.__cgptExporter)return;window.__cgptExporter=!0,await Ft();let e=document.createElement("div");e.id="cgx-host",e.style.cssText="all:initial;position:fixed;z-index:2147483000;bottom:90px;right:16px";let n=e.attachShadow({mode:"open"});n.innerHTML=`
<style>
  :host{all:initial}
  *{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .panel{width:272px;background:#1f1f1f;color:#ececec;border-radius:14px;padding:12px;box-shadow:0 6px 24px rgba(0,0,0,.45);font-size:13px;max-height:calc(100vh - 120px);overflow:auto}
  .hdr{display:flex;align-items:center;gap:8px;margin-bottom:8px}
  .hdr b{flex:1;font-size:14px}
  .icon{background:none;border:0;color:#aaa;cursor:pointer;font-size:15px;padding:2px 4px;border-radius:6px}
  .icon:hover{background:#333;color:#fff}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  button.b{border:0;border-radius:9px;padding:8px 9px;cursor:pointer;color:#fff;background:#3a3a3a;text-align:left;font-size:12.5px;line-height:1.2}
  button.b:hover{filter:brightness(1.15)}
  button.b:disabled{opacity:.5;cursor:default}
  button.md{background:#10a37f}button.pdf{background:#c0392b}button.docx{background:#2b579a}button.html{background:#d35400}button.json{background:#6c5ce7}button.copy{background:#555}
  .wide{grid-column:1/-1}
  .sec{margin-top:10px;border-top:1px solid #333;padding-top:8px}
  .sec>summary{cursor:pointer;color:#bbb;font-size:12px;list-style:none;user-select:none}
  .sec>summary::before{content:'\u25B8 '}.sec[open]>summary::before{content:'\u25BE '}
  .row{display:flex;align-items:center;gap:6px;margin:6px 0;flex-wrap:wrap}
  label{display:flex;align-items:center;gap:6px;cursor:pointer}
  label.row{flex-wrap:nowrap;align-items:flex-start;line-height:1.35}
  label.row input{flex:none;margin:2px 0 0}
  select,input[type=number],input[type=text]{background:#2b2b2b;color:#eee;border:1px solid #444;border-radius:6px;padding:4px 6px;font-size:12px}
  input[type=number]{width:62px}
  .muted{color:#999;font-size:11.5px}
  .status{margin-top:8px;font-size:12px;color:#ddd;min-height:16px;word-wrap:break-word}
  .bar{height:4px;background:#333;border-radius:3px;margin-top:6px;overflow:hidden;display:none}
  .bar>i{display:block;height:100%;width:0;background:#10a37f;transition:width .2s}
  .fab{width:44px;height:44px;border-radius:50%;background:#10a37f;color:#fff;border:0;font-size:20px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4);display:none}
  kbd{background:#333;border-radius:4px;padding:0 4px;font-size:11px}
  /* bulk modal */
  .ov{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center}
  .modal{width:min(640px,92vw);max-height:86vh;background:#1f1f1f;color:#eee;border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:8px;box-shadow:0 10px 40px rgba(0,0,0,.6);font-size:13px}
  .list{flex:1;overflow:auto;border:1px solid #333;border-radius:8px;min-height:200px;max-height:46vh}
  .item{display:flex;gap:8px;align-items:center;padding:5px 8px;border-bottom:1px solid #2a2a2a}
  .item:hover{background:#262626}
  .item .t{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .item .d{color:#888;font-size:11px;white-space:nowrap}
  .item.done .t::after{content:' \u2713 exported';color:#10a37f;font-size:11px}
</style>
<button class="fab" title="Export chat">\u2B07</button>
<div class="panel">
  <div class="hdr"><b>\u{1F4C4} Export this chat</b><button class="icon" data-a="min" title="Minimise">\u2014</button></div>
  <div class="grid">
    <button class="b md" data-f="md">\u26A1 Markdown</button>
    <button class="b pdf" data-f="pdf">\u{1F4D5} PDF</button>
    <button class="b docx" data-f="docx">\u{1F4D8} Word</button>
    <button class="b html" data-f="html">\u{1F310} HTML</button>
    <button class="b json" data-f="json">\u{1F9FE} JSON</button>
    <button class="b copy" data-a="copy">\u{1F4CB} Copy MD</button>
    <button class="b wide" data-a="bulk">\u{1F4DA} Bulk export (all / selected chats)\u2026</button>
  </div>
  <div class="bar"><i></i></div>
  <div class="status">Ready</div>

  <details class="sec" data-k="opts">
    <summary>Options</summary>
    <div class="row">Messages:
      <select data-s="rangeMode"><option value="all">All</option><option value="range">Range</option><option value="last">Last N</option></select>
      <span data-show="range">#<input type="number" min="1" data-s="rangeFrom"> to <input type="number" min="1" data-s="rangeTo" placeholder="end"></span>
      <span data-show="last"><input type="number" min="1" data-s="rangeLast"></span>
    </div>
    <div class="row">Markdown images:
      <select data-s="mdImages"><option value="placeholder">[image] text</option><option value="embed">Embedded in .md</option><option value="files">Separate files (.zip)</option></select>
    </div>
    <label class="row"><input type="checkbox" data-s="timestamps"> Timestamps</label>
    <label class="row"><input type="checkbox" data-s="reasoning"> Include model reasoning (thinking)</label>
    <label class="row"><input type="checkbox" data-s="tools"> Include tool / web-browsing steps</label>
    <label class="row"><input type="checkbox" data-s="versions"> Include other versions (edits / regenerations)</label>
    <div class="sec">
      <label class="row"><input type="checkbox" data-s="useFolder"> Save straight to a folder (no Save dialog)</label>
      <div class="row"><button class="b" data-a="pick">\u{1F4C1} Choose folder</button><span class="muted" data-folder>No folder chosen</span></div>
      <label class="row"><input type="checkbox" data-s="autoBackup"> Auto-backup this chat after every new reply (needs folder)</label>
    </div>
    <div class="sec">
      <label class="row"><input type="checkbox" data-s="sidebarButtons"> \u2B07 buttons in the sidebar chat list</label>
      <div class="row">Sidebar & auto-backup format:
        <select data-s="quickFormat"><option value="md">Markdown</option><option value="docx">Word</option><option value="html">HTML</option><option value="json">JSON</option><option value="pdf">PDF (sidebar only)</option></select>
      </div>
      <div class="muted">Shortcuts: <kbd>Alt+Shift+M</kbd> Markdown \xB7 <kbd>Alt+Shift+P</kbd> PDF \xB7 <kbd>Alt+Shift+W</kbd> Word \xB7 <kbd>Alt+Shift+C</kbd> copy. Change them at chrome://extensions/shortcuts</div>
    </div>
  </details>

  <details class="sec" data-k="scroll">
    <summary>Fallback: capture while scrolling</summary>
    <div class="grid" style="margin-top:6px">
      <button class="b wide" data-a="cap">\u23FA Capture while scrolling</button>
      <button class="b" data-a="auto">\u{1F504} Auto-scroll</button>
      <button class="b" data-a="save">\u{1F4BE} Save .md</button>
      <button class="b wide" data-a="clear" style="background:#5a2a2a">\u{1F5D1} Clear captured</button>
    </div>
  </details>
</div>

<div class="ov">
  <div class="modal">
    <div class="hdr"><b>\u{1F4DA} Bulk export</b><button class="icon" data-a="bclose">\u2715</button></div>
    <div class="row"><input type="text" data-q placeholder="Search chats\u2026" style="flex:1">
      <button class="b" data-a="ball">Select all</button><button class="b" data-a="bnone">None</button></div>
    <div class="list"><div class="muted" style="padding:10px">Loading chats\u2026</div></div>
    <div class="row">Formats:
      <label><input type="checkbox" data-bf="md"> Markdown</label>
      <label><input type="checkbox" data-bf="docx"> Word</label>
      <label><input type="checkbox" data-bf="html"> HTML</label>
      <label><input type="checkbox" data-bf="json"> JSON</label>
    </div>
    <div class="row">
      <label><input type="checkbox" data-s="bulkImages"> Include images (slower)</label>
      <label><input type="checkbox" data-s="bulkSkipUnchanged"> Skip chats unchanged since last export</label>
    </div>
    <div class="muted" data-dest></div>
    <div class="bar" data-bbar><i></i></div>
    <div class="row"><span data-bstatus style="flex:1"></span>
      <button class="b" data-a="bcancel" style="display:none;background:#5a2a2a">Cancel</button>
      <button class="b md" data-a="bstart">Export selected</button></div>
  </div>
</div>`,document.documentElement.appendChild(e);let a=o=>n.querySelector(o),r=o=>[...n.querySelectorAll(o)],s=a(".panel"),c=a(".fab"),p=a(".status"),f=a(".bar"),m=a(".bar>i"),h=o=>{p.textContent=o},g=(o,d)=>{if(!d){f.style.display="none";return}f.style.display="block",m.style.width=Math.round(o/d*100)+"%"};function x(o){s.style.display=o?"block":"none",c.style.display=o?"none":"block",C().panelOpen!==o&&K({panelOpen:o})}x(C().panelOpen),a('[data-a="min"]').onclick=()=>x(!1),c.onclick=()=>x(!0);let v=!1;async function k(o,d){if(v){h("Busy \u2014 please wait\u2026");return}v=!0;let E=performance.now();try{await mt(!0);let $=await d();return $&&h($),!0}catch($){return console.error("[exporter]",$),h(`${o} failed: ${$.message}`),!1}finally{v=!1,g(0,0),console.log(`[exporter] ${o} took ${Math.round(performance.now()-E)} ms`)}}let L=()=>{let o=O();if(!o)throw new Error("Open a conversation first");return o},u=o=>{h(o);let d=o.match(/(\d+)\/(\d+)/);d&&g(+d[1],+d[2])},i=o=>k(Q[o].label,()=>st(L(),o,{onStatus:u})),l=()=>k("Copy",()=>Ut(L(),{onStatus:u}));r("[data-f]").forEach(o=>o.onclick=()=>i(o.dataset.f)),a('[data-a="copy"]').onclick=l;function b(){let o=C();r("[data-s]").forEach(d=>{let E=d.dataset.s;d===n.activeElement&&d.type!=="checkbox"&&d.tagName!=="SELECT"||(d.type==="checkbox"?d.checked=!!o[E]:d.value=o[E]??"")}),r("[data-show]").forEach(d=>d.style.display=d.dataset.show===o.rangeMode?"":"none"),r("[data-bf]").forEach(d=>d.checked=o.bulkFormats.includes(d.dataset.bf))}r("[data-s]").forEach(o=>{o.type==="number"&&o.addEventListener("input",()=>{o.dispatchEvent(new Event("change"))}),o.addEventListener("change",async()=>{let d=o.dataset.s,E=o.type==="checkbox"?o.checked:o.type==="number"?o.value===""?"":+o.value:o.value;await K({[d]:E}),b(),T(),d==="useFolder"&&E&&!await H()&&y(),d==="autoBackup"&&E&&!C().useFolder&&h("Tip: auto-backup needs \u201CSave straight to a folder\u201D turned on")})}),r("[data-bf]").forEach(o=>o.addEventListener("change",()=>{K({bulkFormats:r("[data-bf]").filter(d=>d.checked).map(d=>d.dataset.bf)})})),b();async function w(){let o=await H();a("[data-folder]").textContent=o?`\u{1F4C1} ${o.name}`:ft()?"No folder chosen":"Not supported in this browser"}async function y(){try{await At(),await K({useFolder:!0}),b(),w(),h("\u2705 Folder set \u2014 exports go straight there")}catch(o){o.name!=="AbortError"&&h("Folder: "+o.message)}}a('[data-a="pick"]').onclick=y,w();function T(){let o=C();o.sidebarButtons?Gt(async d=>{if(v)throw new Error("busy");if(!await k("Sidebar export",()=>st(d,C().quickFormat,{onStatus:u})))throw new Error("failed")}):Jt(),o.autoBackup?Yt(async d=>{if(v)return;if(!await R()){h("\u23F8 Auto-backup paused: click any export button once to allow folder access");return}let $=C().quickFormat,M=$==="pdf"?"md":$;v=!0;try{await st(d,M,{}),h(`\u{1F4BE} Auto-backup saved (${new Date().toLocaleTimeString()})`)}finally{v=!1}}):Kt()}T();let S=Rt({setStatus:h,onState:o=>{a('[data-a="cap"]').textContent=o?"\u23F8 Stop capture":"\u23FA Capture while scrolling"},save:(o,d)=>N(new Blob([o],{type:"text/markdown;charset=utf-8"}),P(d)+".md")});a('[data-a="cap"]').onclick=()=>S.active?S.stop():S.start(),a('[data-a="auto"]').onclick=()=>S.auto().catch(o=>h("Error: "+o.message)),a('[data-a="save"]').onclick=()=>S.save(),a('[data-a="clear"]').onclick=()=>S.clear();let F=a(".ov"),A=a(".list"),_=[],I=new Set,ct=!1,X={},Vt=o=>o?new Date(o).toLocaleDateString():"";function z(){let o=a("[data-q]").value.trim().toLowerCase(),d=o?_.filter($=>$.title.toLowerCase().includes(o)):_,E=document.createDocumentFragment();for(let $ of d){let M=document.createElement("label");M.className="item"+(X[$.id]&&X[$.id]>=$.update_time?" done":""),M.innerHTML='<input type="checkbox"><span class="t"></span><span class="d"></span>',M.querySelector(".t").textContent=$.title,M.querySelector(".d").textContent=Vt($.update_time);let U=M.querySelector("input");U.checked=I.has($.id),U.onchange=()=>{U.checked?I.add($.id):I.delete($.id),Ct()},E.appendChild(M)}A.replaceChildren(E),d.length||(A.innerHTML='<div class="muted" style="padding:10px">No chats found</div>'),Ct()}async function Ct(){a("[data-bstatus]").textContent=`${I.size} of ${_.length} selected`;let o=C().useFolder&&await H();a("[data-dest]").textContent=o?`Saves into your folder \u201C${o.name}\u201D (sub-folder per export).`:"Downloads one .zip file. (Tip: set a folder in Options to save files directly.)"}async function Zt(){if(F.style.display="flex",b(),X=(await chrome.storage.local.get("exportLog")).exportLog||{},_.length){z();return}A.innerHTML='<div class="muted" style="padding:10px">Loading chats\u2026</div>';try{_=await Et((o,d)=>{A.innerHTML=`<div class="muted" style="padding:10px">Loading chats\u2026 ${o}${d?" / "+d:""}</div>`}),z()}catch(o){A.innerHTML=`<div class="muted" style="padding:10px">Could not load chats: ${o.message}</div>`}}a('[data-a="bulk"]').onclick=Zt,a('[data-a="bclose"]').onclick=()=>{F.style.display="none"},a("[data-q]").oninput=z,a('[data-a="ball"]').onclick=()=>{let o=a("[data-q]").value.trim().toLowerCase();(o?_.filter(d=>d.title.toLowerCase().includes(o)):_).forEach(d=>I.add(d.id)),z()},a('[data-a="bnone"]').onclick=()=>{I.clear(),z()},a('[data-a="bcancel"]').onclick=()=>{ct=!0,a("[data-bstatus]").textContent="Cancelling\u2026"},a('[data-a="bstart"]').onclick=async()=>{if(v)return;let o=C().bulkFormats;if(!o.length){a("[data-bstatus]").textContent="Pick at least one format";return}let d=_.filter(J=>I.has(J.id));if(!d.length){a("[data-bstatus]").textContent="Select some chats first";return}v=!0,ct=!1;let E=a("[data-bbar]"),$=a("[data-bbar]>i"),M=a('[data-a="bstart"]'),U=a('[data-a="bcancel"]');M.disabled=!0,U.style.display="";try{if(await mt(!0),C().bulkSkipUnchanged){let tt=d.length;if(d=await Nt(d),!d.length){a("[data-bstatus]").textContent=`All ${tt} selected chats are already exported and unchanged`;return}}E.style.display="block";let J=performance.now(),Y=await qt(d,o,{withImages:C().bulkImages,isCancelled:()=>ct,onProgress:(tt,Tt)=>{$.style.width=Math.round(tt/Tt*100)+"%",a("[data-bstatus]").textContent=`Exporting ${tt}/${Tt}\u2026`}}),Qt=((performance.now()-J)/1e3).toFixed(1);X=(await chrome.storage.local.get("exportLog")).exportLog||{},z(),a("[data-bstatus]").textContent=`${Y.cancelled?"\u23F9 Stopped":"\u2705 Done"}: ${Y.ok} exported${Y.failed?`, ${Y.failed} failed`:""} in ${Qt}s \u2192 ${Y.where==="folder"?"your folder":"zip download"}`}catch(J){a("[data-bstatus]").textContent="Bulk export failed: "+J.message}finally{v=!1,M.disabled=!1,U.style.display="none"}},chrome.runtime.onMessage.addListener(o=>{if(o&&(o.type==="toggle-panel"&&x(s.style.display==="none"),o.type==="command")){let d=o.command;d==="copy-md"?l():d==="toggle-panel"?x(s.style.display==="none"):d.startsWith("export-")&&i(d.slice(7))}});let St=location.pathname;setInterval(()=>{location.pathname!==St&&(St=location.pathname,S.reset(),h("Ready"))},1e3)})();})();
