/* Shared scoring and revision renderer for lectures and curated recalled papers. */
(function () {
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const subjects=['Anatomy','Microbiology','Pathology','Pharmacology','Physiology'];
  function render(host,countNode,settings={}) {
    host._vnRevisionCleanup?.();
    const registry=window.VitanovaLectures||[],bank=window.VitanovaQuestionBank||[];
    const data=window.VitanovaPastPapers||{sources:[],questions:[]};
    const papers=settings.collection==='past-paper';
    const bookmarks=window.VitanovaBookmarks,mistakes=window.VitanovaMistakes;
    const byId=new Map(bank.map(q=>[q.id,q]));
    const meta=q=>window.VitanovaQuestionCatalog?.metadata(q)||registry.find(l=>l.id===q.lectureId);
    const sourceKey=q=>window.VitanovaQuestionCatalog?.sourceKey(q)||q.lectureId;
    const labFigure=q=>{
      if(q.labImage)return `<a href="${esc(href(q))}" target="_blank" rel="noopener">View quiz image in lab ↗</a>`;
      const anatomyLab=/^mss-labs-anatomy-0([23])$/.exec(q.lectureId)?.[1];
      if(anatomyLab){
        const figure=/^Figure (0[1-9]|1\d|2[0-3]) — /.exec(q.question)?.[1];
        return figure?`<a href="assets/anatomy-lab-${anatomyLab}/figure-${figure}.jpeg" target="_blank" rel="noopener">View source Figure ${figure} ↗</a>`:'';
      }
      if(q.lectureId==='mss-labs-anatomy-01'){
        const figure=/^Figure (0[1-8]) — /.exec(q.question)?.[1];
        return figure?`<a href="assets/anatomy-lab-1/figure-${figure}.jpeg" target="_blank" rel="noopener">View original Figure ${figure} ↗</a>`:'';
      }
      if(q.lectureId!=='mss-final-pathology-lab-01')return '';
      const number=/^Figure (0[1-9]|1\d|2[0-7]) — /.exec(q.question)?.[1];
      return number?`<a href="assets/pathology-lab-1/figure-${number}.jpeg" target="_blank" rel="noopener">View original Figure ${number} ↗</a>`:'';
    };
    const href=q=>window.VitanovaQuestionCatalog?.href(q)||(registry.find(l=>l.id===q.lectureId)?encodeURIComponent(registry.find(l=>l.id===q.lectureId).file)+'#mcq-'+encodeURIComponent(q.id):'index.html#home');
    const eligible=q=>(!papers||q.kind==='past-paper')&&(!settings.lectureId||q.lectureId===settings.lectureId);
    let mode=papers?'practice':settings.mode==='mistakes'?'mistakes':'saved';
    const responses={saved:new Map(),mistakes:new Map(),practice:new Map(),review:new Map()};
    const optionOrders=new Map();
    function optionOrder(q, system) {
      const immunology=(system||q.system)==='Immunology'||q.subject==='Immunology';
      if(!immunology)return q.options.map((_,index)=>index);
      if(!optionOrders.has(q.id)){
        const order=q.options.map((_,index)=>index);
        for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
        optionOrders.set(q.id,order);
      }
      return optionOrders.get(q.id);
    }
    let order=[],attemptIds=[];const revealed=new Set();
    const filters={system:'all',subject:'all',lecture:settings.lectureId||'all',source:'all',batch:'all',year:'all',query:''};
    const chosenSubjects=new Set(subjects),token=String(Math.random());
    const batches=[...new Set(data.sources.map(s=>s.batch).filter(v=>v!==null&&v!==undefined).map(String))],years=[...new Set(data.sources.map(s=>s.year).filter(v=>v!==null&&v!==undefined).map(String))];
    const opt=(v,t)=>`<option value="${esc(v)}">${esc(t)}</option>`;
    function capture(){attemptIds=Object.entries(mistakes.all()).filter(([,r])=>!r.mastered).map(([id])=>id);}
    capture();
    function selected(){
      if(mode==='review')return data.questions.filter(q=>q.status==='review');
      if(mode==='practice')return bank.filter(eligible);
      const ids=mode==='mistakes'?attemptIds:Object.keys(bookmarks.all());
      return [...new Set(ids)].map(id=>byId.get(id)).filter(q=>q&&eligible(q));
    }
    function visible(){
      const list=selected().filter(q=>{
        const m=meta(q);
        return (filters.system==='all'||m?.system===filters.system)&&(filters.subject==='all'||m?.subject===filters.subject)&&(filters.lecture==='all'||sourceKey(q)===filters.lecture)&&(!papers||chosenSubjects.has(q.subject))&&(filters.source==='all'||q.provenance?.some(r=>r.sourceId===filters.source))&&(filters.batch==='all'||q.provenance?.some(r=>String(data.sources.find(s=>s.id===r.sourceId)?.batch)===filters.batch))&&(filters.year==='all'||q.provenance?.some(r=>String(data.sources.find(s=>s.id===r.sourceId)?.year)===filters.year))&&(!filters.query||filters.query.toLowerCase().trim().split(/\s+/).every(t=>[q.question,...(q.tags||[]),...(q.options||[])].join(' ').toLowerCase().includes(t)));
      });
      const rank=new Map(order.map((id,i)=>[id,i]));return order.length?list.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity)):list;
    }
    function sourceDetails(q){
      if(q.kind!=='past-paper')return '';
      return `<div class="vn-provenance">${q.provenance.map(r=>`<span class="vn-source-badge">${esc(data.sources.find(s=>s.id===r.sourceId)?.label||r.sourceId)} · Q${r.questionNumber} · p${r.page}</span>`).join('')}</div><details class="vn-source-details"><summary>Original recall and source notes</summary><p>${esc(q.editorial.note)}</p>${q.provenance.map(r=>`<p><strong>${esc(data.sources.find(s=>s.id===r.sourceId)?.fileName||r.sourceId)} · page ${r.page} · Q${r.questionNumber}</strong></p><pre>${esc(r.originalText)}</pre>`).join('')}</details>`;
    }
    host.classList.add('vn-saved-host');
    host.innerHTML=`<div class="vn-saved-toolbar" data-vn-revision="${token}"><div class="vn-saved-intro"><span class="eyebrow">${papers?'MSS MIDTERM · RECALLED PAPERS':'YOUR REVISION COLLECTION'}</span><p>${papers?'Practise every recalled question, including repetitions. Answers follow the supplied past-paper key for this exam.':'Answers and explanations appear after each choice. Correct mistake-revision answers are marked mastered.'}</p></div>
      <div class="vn-saved-tools"><label>Collection<select id="vn-saved-mode">${papers?opt('practice','Practice questions')+opt('mistakes','Redo mistakes')+opt('review','Answer-only recalls'):opt('saved','Saved questions')+opt('mistakes','Redo mistakes')}</select></label>
      ${papers?`<label>Source paper<select id="vn-past-source">${opt('all','All source papers')}${data.sources.map(s=>opt(s.id,s.label)).join('')}</select></label>${batches.length?`<label>Batch/cohort<select id="vn-past-batch">${opt('all','All supplied batches')}${batches.map(v=>opt(v,v)).join('')}</select></label>`:''}${years.length?`<label>Year<select id="vn-past-year">${opt('all','All supplied years')}${years.map(v=>opt(v,v)).join('')}</select></label>`:''}<label>Search topics or questions<input id="vn-past-search" type="search" placeholder="For example: median nerve"></label>`:`<label>System<select id="vn-saved-system">${opt('all','All systems')}${[...new Set(registry.map(l=>l.system))].map(x=>opt(x,x)).join('')}</select></label><label>Subject<select id="vn-saved-filter">${opt('all','All subjects')}${[...new Set(registry.map(l=>l.subject))].sort().map(x=>opt(x,x)).join('')}</select></label><label>Lecture or collection<select id="vn-saved-lecture">${opt('all','All lectures and papers')}${registry.map(l=>opt(l.id,`${l.system} · ${l.subject} · ${l.lectureLabel}`)).join('')}${data.questions.length?opt('past-mss-mid','MSS Midterm Past Papers'):''}${window.VitanovaFinalPastQuestions?.length?opt('past-mss-final','MSS Final Past Papers'):''}</select></label>`}
      <button id="vn-saved-mix" type="button">Shuffle questions</button><button id="vn-saved-reset" type="button">${papers?'Reset Current Quiz':'Start new attempt'}</button>${papers?'':'<button id="vn-saved-remove-set" type="button">Remove filtered saved questions</button>'}</div>
      ${papers?`<fieldset class="vn-past-subjects"><legend>Choose one or several subjects</legend><div><button type="button" id="vn-past-all">Select all</button><button type="button" id="vn-past-none">Clear selection</button></div>${subjects.map(s=>`<label><input type="checkbox" value="${s}" checked> ${s} <small>(${data.questions.filter(q=>q.subject===s&&q.status==='ready').length} MCQs / ${data.questions.filter(q=>q.subject===s&&q.status==='review').length} answer-only)</small></label>`).join('')}</fieldset><p class="progress-note">Filters change the visible score; answers are retained for this page session. Reset clears only the selected collection’s attempt answers, never bookmarks or mistake history. Mistake mastery is saved on this device.</p>`:''}
      <div class="vn-saved-stats" aria-live="polite"><strong id="vn-saved-score"></strong><span>Bookmarks and mistakes stay on this device.</span></div><p id="vn-missing-questions" class="vn-storage-warning" hidden></p></div><div id="vn-saved-list" class="vn-saved-list"></div>`;
    let filterPanel,filterToggle,selectionLabel;
    function setFilterPanel(open,moveFocus=false){
      if(!papers)return;
      filterPanel.hidden=!open;filterToggle.setAttribute('aria-expanded',String(open));
      filterToggle.textContent=open?'Hide filters':'Change selection';
      if(moveFocus){
        const heading=host.querySelector('.vn-review-question h3')||host.querySelector('.vn-saved-empty h3');
        if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
        host.querySelector('.vn-past-session').scrollIntoView({block:'start'});
      }
    }
    if(papers){
      const toolbar=host.querySelector('.vn-saved-toolbar');
      toolbar.classList.add('vn-past-toolbar');
      const session=document.createElement('div');session.className='vn-past-session';
      session.innerHTML='<div class="vn-past-selection"><strong id="vn-past-selection-title">Practice questions</strong><p id="vn-past-selection-summary"></p></div><button id="vn-past-toggle" type="button" aria-expanded="true" aria-controls="vn-past-filter-panel">Hide filters</button>';
      toolbar.prepend(session);
      selectionLabel=session.querySelector('#vn-past-selection-summary');filterToggle=session.querySelector('button');
      const intro=toolbar.querySelector('.vn-saved-intro');intro.remove();
      filterPanel=document.createElement('div');filterPanel.id='vn-past-filter-panel';filterPanel.className='vn-past-filter-panel';session.after(filterPanel);
      const tools=toolbar.querySelector('.vn-saved-tools');filterPanel.append(tools,toolbar.querySelector('.vn-past-subjects'));
      const help=document.createElement('details');help.className='vn-past-help';
      const helpSummary=document.createElement('summary');helpSummary.textContent='About answers, scoring and resets';help.append(helpSummary);
      const keyNote=document.createElement('p');keyNote.textContent='Answers follow the supplied past-paper key for this exam. Repeated questions remain included.';help.append(keyNote,toolbar.querySelector('.progress-note'));filterPanel.append(help);
      const apply=document.createElement('button');apply.type='button';apply.id='vn-past-apply';apply.className='vn-past-apply';apply.textContent='Study selected questions →';filterPanel.append(apply);
      const footer=document.createElement('div');footer.className='vn-past-footer';toolbar.append(footer);
      const actions=document.createElement('div');actions.className='vn-past-quick-actions';
      actions.append(host.querySelector('#vn-saved-mix'),host.querySelector('#vn-saved-reset'));actions.children[0].textContent='Shuffle';actions.children[1].textContent='Reset quiz';
      footer.append(toolbar.querySelector('.vn-saved-stats'),actions);
      footer.querySelector('.vn-saved-stats>span').remove();
      const legend=host.querySelector('.vn-past-subjects legend');legend.textContent='Subjects';
      host.querySelectorAll('.vn-past-subjects label').forEach(label=>{const subject=label.querySelector('input').value;label.querySelector('small').textContent='('+data.questions.filter(q=>q.subject===subject).length+')';});
      host.querySelector('#vn-past-all').textContent='All';host.querySelector('#vn-past-none').textContent='Clear';
      filterToggle.addEventListener('click',()=>setFilterPanel(filterPanel.hidden));
      apply.addEventListener('click',()=>setFilterPanel(false,true));
    }
    host.querySelector('#vn-saved-mode').value=mode;
    if(!papers){host.querySelector('#vn-saved-lecture').value=filters.lecture;host.querySelector('#vn-saved-lecture').disabled=Boolean(settings.lectureId);}
    function draw(focus){
      if(!host.querySelector(`[data-vn-revision="${token}"]`))return;
      const items=visible(),answers=responses[mode],records=mistakes.all(),saved=bookmarks.all();
      if(papers){
        const subjectText=chosenSubjects.size===subjects.length?'All subjects':chosenSubjects.size===0?'No subjects':chosenSubjects.size<=2?[...chosenSubjects].join(', '):chosenSubjects.size+' subjects';
        const sourceText=filters.source==='all'?'All source papers':data.sources.find(s=>s.id===filters.source)?.label||filters.source;
        const parts=[subjectText,sourceText];
        if(filters.batch!=='all')parts.push('Batch '+filters.batch);
        if(filters.year!=='all')parts.push(filters.year);
        if(filters.query.trim())parts.push('Search: '+filters.query.trim());
        selectionLabel.textContent=parts.join(' · ');selectionLabel.title=selectionLabel.textContent;
        host.querySelector('#vn-past-selection-title').textContent=host.querySelector('#vn-saved-mode').selectedOptions[0].textContent;
      }
      const removeSet=host.querySelector('#vn-saved-remove-set');
      if(removeSet){removeSet.disabled=mode!=='saved'||items.length===0;removeSet.textContent=items.length?`Remove ${items.length} filtered saved questions`:'No filtered saved questions';}
      if(countNode)countNode.textContent=`${items.length} ${mode==='review'?'answer-only recalls':mode==='practice'?'practice questions':mode==='mistakes'?'mistake questions':'saved questions'}`;
      const scored=items.filter(q=>q.status!=='review'),answered=scored.filter(q=>answers.has(q.id)),correct=answered.filter(q=>answers.get(q.id)===q.answer).length;
      host.querySelector('#vn-saved-score').textContent=mode==='review'?`${items.length} answer-only recalls`:`${correct} correct · ${answered.length} answered · ${scored.length} questions · ${mode==='mistakes'?'Mistake revision':mode==='practice'?'Past-paper practice':'Saved revision'}`;
      if(papers){const score=host.querySelector('#vn-saved-score');score.textContent=score.textContent.replace(/ · (?:Past-paper practice|Mistake revision)$/,'');}
      const missing=(mode==='saved'?Object.keys(saved):mode==='mistakes'?Object.keys(records):[]).filter(id=>!byId.has(id)).length;
      const warning=host.querySelector('#vn-missing-questions');warning.hidden=!missing;warning.textContent=`${missing} question references are unavailable in this version. Your original records have been kept.`;
      const list=host.querySelector('#vn-saved-list');
      if(!items.length)list.innerHTML=`<div class="vn-saved-empty"><h3>${selected().length?'No matching questions':mode==='mistakes'?'No mistakes to redo':mode==='review'?'No unresolved questions':'No saved questions yet'}</h3><p>${papers?'Choose a subject or broaden the filters. Incorrect answers will become available in Redo Mistakes.':'Save questions in a lecture or past-paper practice to add them here.'}</p><a href="index.html#home">Browse lectures →</a></div>`;
      else list.innerHTML=items.map((q,i)=>{
        const m=meta(q),attempted=answers.has(q.id),choice=answers.get(q.id),unresolved=q.status==='review';
        const optionOrderForQuestion=unresolved?[]:optionOrder(q,m?.system);
        return `<article class="vn-review-question" id="${esc(q.id)}" data-question-id="${esc(q.id)}"><div class="vn-review-source"><span>QUESTION ${i+1} OF ${items.length}</span><span>${esc(m?.system||q.system)} · ${esc(m?.subject||q.subject)} · ${esc(m?.lectureLabel||'Midterm Past Papers')}</span></div>${q.kind==='past-paper'?`<div class="vn-provenance">${q.provenance.map(r=>`<span class="vn-source-badge">${esc(data.sources.find(s=>s.id===r.sourceId)?.label||r.sourceId)} · Q${r.questionNumber} · p${r.page}</span>`).join('')}</div>`:''}<h3>${esc(q.question)}</h3>${labFigure(q)}
        ${unresolved?`<p class="progress-note">Answer-only recall</p><button type="button" data-reveal="true">Show recalled answer</button>${revealed.has(q.id)?`<div class="vn-review-explanation" role="status"><strong>Recalled answer: ${esc(q.editorial.recalledAnswer)}</strong></div>`:''}<div class="vn-review-footer"><button class="vn-review-remove" type="button">${Object.hasOwn(saved,q.id)?'Remove bookmark':'Save question'}</button></div>`:`<div class="vn-review-options">${optionOrderForQuestion.map((j,position)=>`<button type="button" class="vn-review-option${attempted?(j===q.answer?' is-correct':j===choice?' is-wrong':''):''}" data-answer="${j}" ${attempted?'disabled':''}><span class="vn-review-letter">${String.fromCharCode(65+position)}</span><span>${esc(q.options[j])}</span></button>`).join('')}</div>${attempted?`<div class="vn-review-explanation" role="status"><strong>${choice===q.answer?'✓ Correct':'Correct answer: '+String.fromCharCode(65+optionOrderForQuestion.indexOf(q.answer))+' — '+esc(q.options[q.answer])}${mode==='mistakes'&&records[q.id]?.mastered?' · Mastered':''}</strong><p>${esc(q.explanation)}</p></div>`:''}<div class="vn-review-footer"><a href="${esc(href(q))}">${q.kind==='past-paper'?'View in Past Papers ↗':'View in original lecture ↗'}</a><button class="vn-review-remove" type="button">${Object.hasOwn(saved,q.id)?'Remove bookmark':'Save question'}</button></div>`}
        ${q.kind==='past-paper'?sourceDetails(q).replace(/<div class="vn-provenance">[\s\S]*?<\/div>/,''):''}</article>`;
      }).join('');
      if(focus){const card=[...list.querySelectorAll('.vn-review-question')].find(c=>c.dataset.questionId===focus.id)||list.querySelector('.vn-review-question');const target=focus.answer?card?.querySelector('.vn-review-explanation'):card?.querySelector('.vn-review-remove');if(target){if(focus.answer)target.tabIndex=-1;target.focus({preventScroll:true});if(papers&&focus.answer)target.scrollIntoView({block:'nearest'});}else if(list.querySelector('h3')){list.querySelector('h3').tabIndex=-1;list.querySelector('h3').focus({preventScroll:true});}}
    }
    host.querySelector('#vn-saved-mode').addEventListener('change',e=>{mode=e.target.value;order=[];optionOrders.clear();if(mode==='mistakes')capture();draw();});
    if(papers){
      host.querySelector('#vn-past-source').addEventListener('change',e=>{filters.source=e.target.value;optionOrders.clear();draw();});
      for(const field of ['batch','year'])host.querySelector('#vn-past-'+field)?.addEventListener('change',e=>{filters[field]=e.target.value;optionOrders.clear();draw();});
      host.querySelector('#vn-past-search').addEventListener('input',e=>{filters.query=e.target.value;optionOrders.clear();draw();});
      host.querySelector('.vn-past-subjects').addEventListener('change',e=>{if(e.target.type!=='checkbox')return;e.target.checked?chosenSubjects.add(e.target.value):chosenSubjects.delete(e.target.value);optionOrders.clear();draw();});
      for(const [id,all]of [['vn-past-all',true],['vn-past-none',false]])host.querySelector('#'+id).addEventListener('click',()=>{chosenSubjects.clear();host.querySelectorAll('.vn-past-subjects input').forEach(c=>{c.checked=all;if(all)chosenSubjects.add(c.value);});optionOrders.clear();draw();});
    }else for(const [name,selector]of [['system','#vn-saved-system'],['subject','#vn-saved-filter'],['lecture','#vn-saved-lecture']])host.querySelector(selector).addEventListener('change',e=>{filters[name]=e.target.value;order=[];optionOrders.clear();draw();});
    host.querySelector('#vn-saved-reset').addEventListener('click',()=>{responses[mode].clear();order=[];optionOrders.clear();if(mode==='mistakes')capture();draw();});
    host.querySelector('#vn-saved-remove-set')?.addEventListener('click',()=>{
      if(mode!=='saved')return;
      const matches=visible();
      if(!matches.length)return;
      const parts=[filters.system,filters.subject,filters.lecture==='all'?'all lectures':registry.find(l=>l.id===filters.lecture)?.lectureLabel].filter(v=>v&&v!=='all');
      const scope=parts.length?parts.join(' · '):'all saved questions';
      if(!window.confirm('Remove '+matches.length+' saved questions from '+scope+'? This cannot be undone.'))return;
      matches.forEach(q=>bookmarks.set(q.id,false));
      order=[];draw();
    });
    host.querySelector('#vn-saved-mix').addEventListener('click',()=>{optionOrders.clear();order=visible().map(q=>q.id);for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}draw();});
    host.querySelector('#vn-saved-list').addEventListener('click',e=>{const card=e.target.closest('.vn-review-question');if(!card)return;const id=card.dataset.questionId,q=byId.get(id);if(!q)return;if(e.target.closest('[data-reveal]')){revealed.add(id);if(papers)setFilterPanel(false);draw({id,answer:true});return;}if(q.status==='review'){if(e.target.closest('.vn-review-remove')){bookmarks.set(id,!bookmarks.has(id));draw();}return;}const option=e.target.closest('[data-answer]');if(option&&!responses[mode].has(id)){const answer=Number(option.dataset.answer);responses[mode].set(id,answer);if(papers)setFilterPanel(false);mistakes.record(id,answer===q.answer,mode==='mistakes');draw({id,answer:true});}else if(e.target.closest('.vn-review-remove')){const ids=visible().map(x=>x.id),i=ids.indexOf(id);bookmarks.set(id,!bookmarks.has(id));draw({id:mode==='saved'?ids[i+1]||ids[i-1]:id});}});
    const update=()=>draw();window.addEventListener('vitanova:bookmarks-changed',update);
    const external=e=>{if(e.detail?.external||e.detail?.imported){capture();draw();}};window.addEventListener('vitanova:storage-changed',external);
    host._vnRevisionCleanup=()=>{window.removeEventListener('vitanova:bookmarks-changed',update);window.removeEventListener('vitanova:storage-changed',external);};
    draw();
    if(papers){const requested=new URLSearchParams(location.hash.split('?')[1]||'').get('question');if(requested){const node=[...host.querySelectorAll('[data-question-id]')].find(n=>n.dataset.questionId===requested);if(node){node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'start'});}}}
  }
  window.VitanovaSaved={render};
})();
