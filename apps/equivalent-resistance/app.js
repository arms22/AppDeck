(() => {
  const find = (id) => document.getElementById(id);
  let nextId = 0;
  let copyText = '';

  function formatResistance(value) {
    const scale = value >= 1e6 ? 1e6 : value >= 1e3 ? 1e3 : 1;
    const unit = scale === 1e6 ? 'MΩ' : scale === 1e3 ? 'kΩ' : 'Ω';
    return `${value === 0 ? '0' : (value / scale).toPrecision(4)} ${unit}`;
  }

  function addRow(value = '', unit = '1000') {
    const id = ++nextId;
    const row = document.createElement('div');
    row.className = 'resistor-row';
    row.innerHTML = `<label for="value-${id}"><span class="resistor-label"></span><input id="value-${id}" type="text" inputmode="decimal" autocomplete="off" placeholder="未入力" aria-describedby="error-${id}" /></label><label for="unit-${id}">単位<select id="unit-${id}"><option value="1">Ω</option><option value="1000">kΩ</option><option value="1000000">MΩ</option></select></label><button type="button">削除</button><p id="error-${id}" class="error" hidden></p>`;
    row.querySelector('input').value = value;
    row.querySelector('select').value = unit;
    row.querySelector('button').addEventListener('click', () => {
      const target = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      update();
      (target?.querySelector('input') || find('add')).focus();
    });
    find('resistors').append(row);
    return row;
  }

  function drawCircuit(resistors, parallel) {
    if (!resistors.length) {
      find('circuit').textContent = '抵抗を入力すると回路図を表示します。';
      return;
    }
    const width = parallel ? 360 : Math.max(360, resistors.length * 160 + 80);
    const height = parallel ? resistors.length * 90 + 40 : 140;
    const parts = resistors.map((resistor, index) => {
      const x = parallel ? 140 : 80 + index * 160;
      const y = parallel ? 50 + index * 90 : 80;
      return `<path d="M${parallel ? 40 : x - 40} ${y} H${x} M${x + 80} ${y} H${parallel ? 320 : x + 120}"/><rect x="${x}" y="${y - 12}" width="80" height="24"/><text x="${x + 40}" y="${y - 25}" text-anchor="middle" stroke="none">${resistor.name}: ${formatResistance(resistor.value)}</text>`;
    }).join('');
    const lastY = 50 + (resistors.length - 1) * 90;
    find('circuit').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${parallel ? '並列' : '直列'}接続の回路図"><g fill="none" stroke="currentColor" stroke-width="2">${parts}${parallel ? `<path d="M20 50 H40 V${lastY} M340 50 H320 V${lastY}"/><circle cx="20" cy="50" r="4"/><circle cx="340" cy="50" r="4"/>` : `<circle cx="40" cy="80" r="4"/><circle cx="${width - 40}" cy="80" r="4"/>`}</g></svg>`;
  }

  function update() {
    copyText = '';
    find('copy').disabled = true;
    find('copy-status').textContent = '';
    const resistors = [];
    let invalid = false;
    const rows = [...find('resistors').children];
    rows.forEach((row, index) => {
      const name = `R${index + 1}`;
      row.querySelector('.resistor-label').textContent = name;
      row.querySelector('button').setAttribute('aria-label', `${name}を削除`);
      row.querySelector('button').disabled = rows.length <= 2;
      const input = row.querySelector('input');
      const raw = input.value.trim();
      const value = Number(raw) * Number(row.querySelector('select').value);
      const valid = raw === '' || (/^[+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) && Number.isFinite(value) && value >= 0 && (value > 0 || Number(raw) === 0));
      input.setAttribute('aria-invalid', String(!valid));
      row.querySelector('.error').hidden = valid;
      row.querySelector('.error').textContent = valid ? '' : '0以上の数値を入力してください。大きすぎる値・小さすぎる値は扱えません。';
      invalid ||= !valid;
      if (valid && raw !== '') resistors.push({ name, value });
    });
    const parallel = find('connection').value === 'parallel';
    find('formula').textContent = parallel ? 'R = 1 / (1/R1 + 1/R2 + …)' : 'R = R1 + R2 + …';
    find('substitution').textContent = '';
    find('result').textContent = '—';
    drawCircuit(invalid ? [] : resistors, parallel);
    if (invalid || resistors.length < 2) {
      find('status').textContent = invalid ? '入力内容を確認してください。' : '抵抗値を2本以上入力してください。';
      return;
    }
    const values = resistors.map((resistor) => resistor.value);
    const minimum = Math.min(...values);
    const result = parallel ? minimum === 0 ? 0 : minimum / values.reduce((sum, value) => sum + minimum / value, 0) : values.reduce((sum, value) => sum + value, 0);
    if (!Number.isFinite(result) || (result === 0 && minimum > 0)) {
      find('status').textContent = '計算可能な数値の範囲を超えています。抵抗値を調整してください。';
      return;
    }
    copyText = formatResistance(result);
    find('result').textContent = copyText;
    find('status').textContent = `${parallel ? '並列' : '直列'}接続・抵抗${values.length}本${parallel && minimum === 0 ? '（0 Ωの枝があるため、合成抵抗は0 Ωです）' : ''}`;
    const terms = resistors.map(({ value }) => `${value} Ω`);
    find('substitution').textContent = parallel && minimum === 0 ? '0 Ωの抵抗が端子間を短絡します。R = 0 Ω' : `R = ${parallel ? `1 / (${terms.map((term) => `1/(${term})`).join(' + ')})` : terms.join(' + ')} = ${copyText}`;
    find('copy').disabled = false;
  }

  function reset() {
    find('resistors').replaceChildren();
    find('connection').value = 'series';
    addRow('1');
    addRow('2.2');
    update();
  }

  find('resistors').addEventListener('input', update);
  find('resistors').addEventListener('change', update);
  find('connection').addEventListener('change', update);
  find('add').addEventListener('click', () => {
    const row = addRow();
    update();
    row.querySelector('input').focus();
  });
  find('reset').addEventListener('click', reset);
  find('copy').addEventListener('click', async () => {
    const text = copyText;
    try {
      await navigator.clipboard.writeText(text);
      find('copy-status').textContent = 'コピーしました。';
    } catch {
      find('copy-status').textContent = 'コピーできませんでした。表示された結果を選択してコピーしてください。';
    }
  });
  reset();
})();
