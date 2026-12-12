for (const figure of document.querySelectorAll('.view-pair figure')) {
  const range = figure.querySelector('input');
  const presets = figure.querySelector('.view-presets');
  const [left, split, right] = presets.querySelectorAll('button');
  const update = () => {
    const value = range.valueAsNumber;
    range.parentNode.toggleAttribute('data-edge', value === 100 || value === 0);
    range.parentNode.style.setProperty('--split', value + '%');
    range.setAttribute('aria-valuetext', value + '% ' + left.textContent + ', ' + (100 - value) + '% ' + right.textContent);
    for (const button of [left, split, right]) {
      button.setAttribute('aria-pressed', String(button.dataset.percent === range.value));
    }
  };
  range.addEventListener('input', update);
  for (const button of [left, split, right]) {
    button.onclick = () => {
      range.value = button.dataset.percent;
      update();
    };
  }
  update();
  presets.hidden = range.hidden = false;
}
