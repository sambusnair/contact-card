(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const fmt = n => n.toLocaleString('en-US', {maximumFractionDigits: 2});
  const pct = (n, d) => fmt(100 * n / d) + '%';
  function make(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }

  // Each calculation returns a headline, an explanation and optionally a split of the sample.
  // A string on its own describes inconsistent inputs.
  let sequence = 0;
  function lab(id, title, hint, fields, calculate) {
    const box = get(id + '-lab');
    const form = make('form',''), inputs = make('div','','controls');
    const result = make('div','','result');
    result.setAttribute('role','status');
    const reset = make('button','Reset example ↺');
    reset.type = 'reset';
    form.append(inputs, result, reset);
    box.append(make('p','Try it · ' + String(++sequence).padStart(2,'0'),'kicker'),
      make('h3',title),make('small',hint),form);
    const numbers = fields.map(([label,value,min = 0,step = 1,max = 100000000]) => {
      const wrap = make('label',label);
      const field = document.createElement('input');
      Object.assign(field,{type:'number',min,max,step,required:true,defaultValue:value,
        inputMode:step === 1 ? 'numeric' : 'decimal'});
      wrap.append(field);
      inputs.append(wrap);
      return field;
    });
    function update() {
      const invalid = numbers.findIndex(n => !n.validity.valid);
      const answer = invalid < 0 ? calculate(...numbers.map(n => n.valueAsNumber)) :
        fields[invalid][0] + ' needs a ' + (numbers[invalid].step === '1' ? 'whole number' : 'number (up to two decimal places)') +
        ' from ' + numbers[invalid].min + ' to ' + fmt(+numbers[invalid].max) + '.';
      const error = typeof answer === 'string';
      result.classList.toggle('invalid',error);
      if (error) {
        result.replaceChildren(make('strong','Check the figures'),make('span',answer));
        return;
      }
      const [headline,detail,parts] = answer;
      result.replaceChildren(make('strong',headline),make('span',detail));
      if (!parts || parts.every(([,count]) => count === 0)) return;
      const bar = make('div','','breakdown'), key = make('div','','legend');
      bar.setAttribute('aria-hidden','true');
      for (const [name,count] of parts) {
        const block = make('i','');
        block.style.flex = String(count);
        bar.append(block);
        key.append(make('span',name + ' ' + fmt(count)));
      }
      result.append(bar,key);
    }
    form.addEventListener('input',update);
    form.addEventListener('submit',event => event.preventDefault());
    form.addEventListener('reset',() => requestAnimationFrame(update));
    update();
  }

  lab('contact','How many fixes held?','Change the repeat count. Only include repeats from the initial fixes, once per issue.',
    [['Eligible issues',200,1],['Initial fixes',150],['Issues repeated',10]], (total,fixed,repeat) => {
      if (fixed > total || repeat > fixed) return 'Initial fixes cannot exceed eligible issues. Repeats cannot exceed initial fixes.';
      const held = fixed - repeat;
      return [pct(held,total) + ' verified FCR', 'Initial FCR was ' + pct(fixed,total) + '. ' +
        fmt(held) + ' of ' + fmt(total) + ' issues stayed resolved after the first interaction.',
        [['Held',held],['Other issues',total-fixed],['Repeated',repeat]]];
    });

  lab('quality','Count each failed case once','Both groups include the overlap. Try changing “In both groups” from 3 to 0.',
    [['Cases reviewed',100,1],['Missing details',8],['Fix redone',5],['In both groups',3]],(total,missing,redo,both) => {
      if (both > Math.min(missing,redo)) return 'The overlap cannot exceed the smaller group.';
      const failed = missing + redo - both;
      if (failed > total) return 'Distinct failed cases cannot exceed the sample. Check the counts and overlap.';
      return [pct(total-failed,total) + ' First Time Right',
        fmt(missing) + ' + ' + fmt(redo) + ' − ' + fmt(both) + ' = ' + fmt(failed) +
        ' distinct failures. ' + fmt(total-failed) + ' of ' + fmt(total) + ' passed.',
        [['Details only',missing-both],['Both',both],['Fix only',redo-both]]];
    });

  lab('time','What does one long wait do?','Enter elapsed minutes for five resolved incidents.',
    [6,8,10,16,180].map((n,i) => ['Incident ' + (i+1),n]),(...minutes) => {
      minutes.sort((a,b) => a-b);
      const sum = minutes.reduce((a,b) => a+b,0);
      return [fmt(sum/5) + ' min MTTR · ' + fmt(minutes[2]) + ' min median',
        fmt(sum) + ' minutes ÷ 5 incidents. In order from shortest to longest, the waits were ' + minutes.map(fmt).join(', ') + ' minutes.'];
    });

  lab('survey','Who is missing from the score?','Count one valid rating per invitation. Change the invitation count to 800.',
    [['Invitations',400,1],['Positive (4–5)',68],['Neutral (3)',8],['Negative (1–2)',4]],(sent,good,neutral,bad) => {
      const replies = good+neutral+bad;
      if (replies > sent) return 'There are more ratings than invitations. Check for duplicate replies.';
      if (!replies) return ['No ratings yet','Response rate is 0%. CSAT and DSAT are undefined until someone responds.'];
      return [pct(good,replies) + ' CSAT · ' + pct(bad,replies) + ' DSAT',
        fmt(replies) + ' of ' + fmt(sent) + ' invitations received a rating. Response rate is ' + pct(replies,sent) + '.',
        [['Positive',good],['Neutral',neutral],['Negative',bad]]];
    });

  lab('burn','Are misses coming too fast?','Try 10 misses, then 20. A 100% objective has no error budget, so the burn ratio is undefined.',
    [['Target (%)',95,0.01,0.01,100],['Assessed tickets',200,1],['Missed target',16]],(target,total,misses) => {
      if (misses > total) return 'Misses cannot exceed assessed tickets.';
      const attainment = pct(total-misses,total) + ' attainment. ';
      // Compare in basis points before rounding the display.
      const allowed = 10000 - Math.round(target*100);
      if (!allowed) return ['No error budget',attainment + (misses ? 'Every miss breaks the 100% target.' : 'All tickets met target.')];
      const rate = misses*10000 / (total*allowed);
      const state = rate > 1 ? 'above pace' : rate === 1 ? 'on pace' : 'below pace';
      const display = rate !== 1 && fmt(rate) === '1' ? (rate > 1 ? '>1' : '<1') : rate > 0 && rate < 0.005 ? '<0.01' : fmt(rate);
      return [display + '× burn · ' + state,attainment + 'Observed misses ' + pct(misses,total) +
        ' ÷ allowed misses ' + fmt(allowed/100) + '%. ' + (rate > 1 ? 'Check the most recent shift and the tickets closest to breach.' : 'Keep checking shorter windows for spikes.')];
    });

  lab('queue','When will the queue clear?','Use one reporting window. Include reopens in inflow. Try setting outflow to 300 or 280.',
    [['Open at start',240],['Inflow',300],['Outflow',340],['Working days',5,1]],(start,inflow,outflow,days) => {
      const open = start+inflow-outflow, net = outflow-inflow;
      if (open < 0) return 'Outflow exceeds the work available. Check the opening count and inflow.';
      const pace = fmt(Math.abs(net)/days);
      return [fmt(open) + ' open · ' + (net === 0 ? 'flat' : (net > 0 ? 'down ' : 'up ') + pace + ' per day'),
        !open ? 'The queue is clear at the end of this window.' : net <= 0 ?
        'There is no clearance date at this pace. Outflow must exceed inflow to reduce the queue.' :
        'Allow ' + fmt(Math.ceil(open*days/net)) + ' more working days at this pace, rounded up.'];
    });

  const questions = [
    ['A user calls twice about one fault. Both tickets met target. What survives the seven-day check?',
      ['Two FCR successes','One issue with no verified FCR credit','One FCR success because neither ticket reopened'],1,
      'The second ticket is a repeat contact. The two SLA results remain valid.'],
    ['Of 50 cases, six lacked details and four needed a new fix. Two failed both checks. What is First Time Right?',
      ['80%','88%','84%'],2,'Six plus four minus two gives eight distinct failures. The other 42 of 50 passed.'],
    ['L1 calls back with a working fix. The case passes every quality check. What can it earn here?',
      ['First Time Right and first-level resolution','First Contact Resolution','No quality credit'],0,
      'A callback breaks the first-contact rule. L1 still resolved it correctly.'],
    ['Three tickets took 5, 10 and 75 minutes. What is their MTTR?',
      ['10 minutes','30 minutes','45 minutes'],1,'The sum is 90 minutes. Divide by three. The median is 10.'],
    ['There are 200 invitations and 40 replies, including 36 positive ratings. What should you report?',
      ['18% CSAT','90% CSAT and 20% response','90% CSAT and 80% response'],1,'Use replies for CSAT and invitations for response rate.'],
    ['A 98% target allows 2% misses. Six tickets out of 100 miss. What is the burn rate?',
      ['3×','0.33×','6×'],0,'The observed 6% miss rate is three times the 2% allowance.'],
    ['In five days, 100 tickets arrive and 100 leave. There are still 40 open. When will the backlog clear at this pace?',
      ['Two days','Five days','It will stay at 40'],2,'The queue has zero net reduction.'],
    ['A vendor reports fewer complaints after a survey change. What would you check first?',
      ['Whether to increase the target','Invitation coverage, response rates and comments by channel','Only the new average score'],1,
      'Find out who had a chance to respond before concluding the experience improved.']
  ];
  const quizBox = get('desk-quiz');
  quizBox.append(make('p','Knowledge check','kicker'), make('h3','Ready for the service review?'));
  for (const [tag,id] of [['div','question-box'],['p','explanation'],['button','advance']]) {
    const node = make(tag,'');
    node.id = id;
    quizBox.append(node);
  }
  get('explanation').setAttribute('role','status');
  function quiz() {
    let index = 0, score = 0, locked = false;
    const mistakes = [], box = get('question-box'), feedback = get('explanation'), next = get('advance');
    const focus = node => { node.tabIndex = -1; node.focus(); };
    function show(moveFocus) {
      locked = false;
      feedback.textContent = '';
      next.hidden = true;
      const [question,choices,correct,why] = questions[index];
      const progress = make('div','','progress');
      const tally = make('span','Score ' + score + '/' + questions.length);
      progress.append(make('span','Question ' + (index+1) + ' of ' + questions.length),tally);
      const title = make('h4',question);
      const options = choices.map((choice,i) => {
        const button = make('button',choice,'answer');
        button.type = 'button';
        button.addEventListener('click',() => {
          if (locked) return;
          locked = true;
          const right = i === correct;
          if (right) score++;
          else {
            mistakes.push(index);
            button.classList.add('wrong');
          }
          options.forEach(el => el.disabled = true);
          options[correct].classList.add('correct');
          tally.textContent = 'Score ' + score + '/' + questions.length;
          feedback.textContent = (right ? 'Correct. ' : 'Answer — ' + choices[correct] + '. ') + why;
          next.textContent = index + 1 === questions.length ? 'See results →' : 'Next question →';
          next.hidden = false;
          next.focus();
        });
        return button;
      });
      box.replaceChildren(progress,title,...options);
      if (moveFocus) focus(title);
    }
    next.addEventListener('click',() => {
      if (index === questions.length) {
        index = score = mistakes.length = 0;
        show(true);
      } else if (locked && ++index === questions.length) {
        feedback.textContent = '';
        const title = make('h4',score + '/' + questions.length + (mistakes.length ? ' · Review your answers' : ' · All correct!'));
        box.replaceChildren(title);
        if (mistakes.length) {
          const list = make('ol','');
          mistakes.forEach(i => {
            const [q,choices,correct,why] = questions[i];
            const li = make('li',q+' ');
            li.append(make('strong',choices[correct]+'. '),document.createTextNode(why));
            list.append(li);
          });
          box.append(list);
        }
        next.textContent = 'Try again ↻';
        focus(title);
      } else if (locked) show(true);
    });
    show(false);
  }
  quiz();
})();
