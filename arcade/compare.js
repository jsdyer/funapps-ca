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
  const choice = figure.querySelector('.view-choice');
  if (choice) {
    const options = choice.querySelectorAll('[data-compare]');
    const images = figure.querySelectorAll('[data-angle]');
    for (const option of options) {
      option.onclick = () => {
        for (const item of options) item.setAttribute('aria-pressed', String(item === option));
        for (const image of images) image.hidden = image.dataset.angle !== option.dataset.compare;
        right.textContent = option.textContent;
        // Show both sides again when the original filled the whole frame.
        if (range.valueAsNumber === 100) range.value = '50';
        update();
      };
    }
    choice.hidden = false;
  }
  update();
  presets.hidden = range.hidden = false;
}
