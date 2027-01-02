(() => {
  'use strict';
  const get = id => document.getElementById(id);
  function make(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function priority(){
    const wide = Number(get('impact').value)
    const urgent = get('urgency').value==='1' && !get('backup').checked
    const level = 3 - wide - Number(urgent)
    get('priority').textContent = 'P'+level+' · '+['','Immediate','High','Routine'][level]
    get('action').textContent = get('backup').checked
      ? 'Confirm the backup is keeping up. Keep an owner on the failed printer and agree the next check.'
      : level===1 ? 'Escalate now. Check major incident criteria and agree an update time with dispatch.'
      : urgent ? 'Find another station now and check whether this job blocks the whole shipment.'
      : wide ? 'Bring in the print team and set a checkpoint before the loading deadline.'
      : 'Log the incident, agree a restoration time and monitor the queue.'
  }
  function clock(){
    const n = Number(get('minutes').value)
    const time = minutes => '0'+Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0')
    get('elapsed').textContent = n
    get('restored').textContent = 'Printing restored at '+time(520+n)
    get('sla').textContent = '30-minute SLA '+(n<=30?'met':'missed')+' · deadline 09:10'
    get('truck').textContent = 'Parcel ready at '+time(525+n)+' · '+(n<=15?'makes the truck':'misses the truck by '+(n-15)+' min')
  }
  get('priority-lab').addEventListener('change',priority)
  get('minutes').addEventListener('input',clock)
  priority()
  clock()
  const questions = [
    ['A new starter needs access to the warehouse printer. What should you raise?', ['Incident','Service request','Problem'],1,'The user is asking for an agreed service that has yet to be provided.'],
    ['The spare printer works. The original queue still stalls every morning. What should you investigate?', ['A recurring problem','A new access request','The survey length'],0,'The workaround restores service while problem management investigates recurrence.'],
    ['A single blocked account prevents every shipment from leaving. What should guide priority?', ['The number of tickets','The job title of the caller','Business impact and time pressure'],2,'One blocked account can stop a whole operation.'],
    ['Printing returns at 09:05 after an 08:40 call. The truck left at 09:00. How would you report this?', ['Both targets met','Restoration SLA met, dispatch missed','Restoration SLA missed'],1,'The fix took 25 minutes against a 30-minute target, but the business deadline had passed.'],
    ['Out of 50 valid ratings, 35 are positive and 10 are neutral. What is DSAT?', ['10%','30%','14.3%'],0,'Five ratings were negative. Five divided by 50 is 10%.']
  ]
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
  quiz()
})();