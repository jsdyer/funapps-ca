// The last evening passage, one move at a time. The game ends as the boat exits.
const moves = [
  [3, 'entry', '', 'The boat is going up. Would you fill or drain the chamber first?'],
  [2, 'entry', '', 'Drain one level. The boat stays put on the lower side.'],
  [1, 'entry', '', 'Drain again. The water in the chamber is still one level too high.'],
  [0, 'entry', '', 'Drain once more. The water now matches on both sides of the entry gate.'],
  [0, 'entry', 'entry', 'Open the entry gate. The water is level all the way to the far gate.'],
  [0, 'chamber', 'entry', 'Move the boat into the chamber. The entry gate is still open.'],
  [0, 'chamber', '', 'Close the entry gate to keep the water you’re about to add.'],
  [1, 'chamber', '', 'Fill once. The boat rises with the water.'],
  [2, 'chamber', '', 'Fill again. The boat is halfway up.'],
  [3, 'chamber', '', 'Fill a third time. The water is back where it started, now with the boat inside.'],
  [4, 'chamber', '', 'One last fill. The boat is level with the upper channel.'],
  [4, 'chamber', 'exit', 'Open the exit gate. The entry gate stays closed.'],
  [4, 'exit', 'exit', 'Move the boat out. Four levels up in twelve moves.']
];
const part = id => document.getElementById('lock-' + id);
const slider = part('range');
function show(step) {
  const [level, position, gate, note] = moves[step];
  const y = 268 - level * 28;
  const x = {entry:120, chamber:360, exit:600}[position];
  part('left').style.display = gate === 'entry' ? 'none' : '';
  part('right').style.display = gate === 'exit' ? 'none' : '';
  part('water').setAttribute('y', y);
  part('boat').setAttribute('transform', 'translate(' + x + ' ' + (position === 'entry' ? 268 : y) + ')');
  part('scene').textContent = 'Boat at ' + position + '. Entry level 0, chamber ' + level + ', exit 4. ' +
    (gate ? 'Only the ' + gate + ' gate is open.' : 'Both gates are closed.');
  part('level').textContent = level;
  slider.value = step;
  part('next').textContent = step === moves.length - 1 ? 'Start over' : 'Next move';
  part('back').disabled = !step;
  const count = document.createElement('strong');
  count.textContent = step ? 'Move ' + step + ' of 12' : 'Before the first move';
  part('note').replaceChildren(count, note);
}
part('back').addEventListener('click', () => show(slider.valueAsNumber - 1));
part('next').addEventListener('click', () => show((slider.valueAsNumber + 1) % moves.length));
slider.addEventListener('input', () => show(slider.valueAsNumber));
show(0);
part('steps').hidden = false;
