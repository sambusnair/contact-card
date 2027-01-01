(() => {
  'use strict';
  const get = id => document.getElementById(id);
  function make(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function contextDemo() {
    const buttons = [...get('context-lab').querySelectorAll('button')];
    function predict(index) {
      buttons.forEach((el,i) => el.setAttribute('aria-pressed',String(index === i)));
      get('clue').textContent = index ? 'Nobody on this floor can connect.' : 'Everyone else is online.';
      const values = index ? [12,85,3] : [82,15,3];
      const rows = ['laptop','router','printer'].map((word,i) => {
        const row = make('div','','chance');
        const track = make('span','','track');
        const fill = make('i','');
        fill.style.width = values[i] + '%';
        track.append(fill);
        row.append(make('span',word),track,make('b',values[i]+'%'));
        return row;
      });
      get('chances').replaceChildren(...rows);
    }
    buttons.forEach((button,i) => button.addEventListener('click',() => predict(i)));
    predict(0);
  }
  function route() {
    const devices = Number(get('devices').checked);
    const urgent = Number(get('urgent').checked);
    const weight = Number(get('urgency').value);
    const score = devices * 3 + urgent * weight - 2;
    get('urgency-value').textContent = '× ' + weight;
    get('formula').textContent = '(' + devices + ' × 3) + (' + urgent + ' × ' + weight + ') − 2 = ' + score;
    get('team').textContent = score > 0 ? 'Network team' : 'Desktop support';
  }
  function memory() {
    const size = Number(get('billions').value) * Number(get('depth').value) / 8;
    const capacity = Number(get('capacity').value);
    const room = capacity - size;
    get('total').textContent = size + ' GB of weights / ' + capacity + ' GB';
    get('memory-bar').style.width = Math.min(100,size / capacity * 100) + '%';
    get('memory-bar').style.background = room > 0 ? 'var(--lime)' : '#ffb99c';
    get('headroom').textContent = room > 0 ? room + ' GB left before overhead. Actual fit depends on your settings.' :
      room === 0 ? 'No space left for the cache or runtime. Try fewer bits or a smaller model.' :
      (-room) + ' GB over capacity before overhead. Try a smaller model or offload some layers.';
  }
  const questions = [
    ['Which task is a good first use of an LLM for the Wi-Fi ticket?',
      ['Confirm a building-wide outage','Draft a question about affected devices','Identify a broken router without evidence'],1,
      'The model can draft a useful question. The cause and scope still need evidence.'],
    ['What is a token?',
      ['A unit of input or output such as part of a word','A complete sentence every time','A number learned during training'],0,
      'A tokeniser breaks text into units. A word can take several tokens.'],
    ['What helps a transformer distinguish “turn it down” from “the server is down”?',
      ['The size of its power supply','The number of decimal places in one weight','Attention to the surrounding tokens'],2,
      'Attention uses context to build a representation of each token.'],
    ['What does 14B describe in a model name?',
      ['14 billion stored answers','About 14 billion parameters','A 14 GB context window'],1,
      'Parameters are learned numbers such as weights and biases. The storage format determines their size.'],
    ['One device is affected, the call is urgent, the urgency weight is 4 and the bias is −2. What is the score?',
      ['2','5','−2'],0,
      'The device term is zero. The urgency term is 1 × 4. Add the bias and the result is 2.'],
    ['When does the optimiser normally update weights?',
      ['Every time you open the chat','When the context gets longer','During training'],2,
      'Training uses gradients to adjust parameters. Ordinary inference uses the learned values.'],
    ['How much raw storage do 14 billion four-bit weights need?',
      ['56 GB','7 GB','14 GB'],1,
      '14 billion × 4 bits ÷ 8 is 7 billion bytes. The cache and other data require more.'],
    ['Which statement about FP4 and FP8 is generally true?',
      ['FP4 always gives more precise answers','FP8 uses half as many bits','FP8 usually represents finer differences'],2,
      'FP8 uses twice as many bits per value as FP4. The effect on model quality depends on the quantisation method.'],
    ['A long chat uses more memory with the same model. What is a likely reason?',
      ['The KV cache grew','The GPU gained cores','The model doubled its parameter count'],0,
      'The cache keeps information from previous tokens so the model can reuse it.'],
    ['Why might an older 24 GB GPU run a 32B Q4 model better than a newer 16 GB card?',
      ['Older hardware always has higher TOPS','It can leave room for overhead and avoid CPU offloading','PCIe turns system RAM into equally fast VRAM'],1,
      'The raw weights alone are about 16 GB. A suitable version may fit in 24 GB with the cache and buffers.']
  ];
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
  if (get('context-lab')) contextDemo();
  if (get('weight-lab')) { get('weight-lab').addEventListener('input',route); route(); }
  if (get('memory-lab')) { get('memory-lab').addEventListener('input',memory); memory(); }
  if (get('ai-quiz')) quiz();
})();