import { LOOK, SHIRT_MAX, cleanShirt, randomLook, shirtText } from '../../../shared/game.ts';
import type { Look, LookPart } from '../../../shared/game.ts';
import { Visor } from './Visor.tsx';

const ROWS: [LookPart, string][] = [
  ['skin', 'Pele'], ['hair', 'Cabelo'], ['hairColor', 'Cor do cabelo'], ['face', 'Rosto'], ['top', 'Camisa'], ['print', 'Estampa'],
  ['bottom', 'Parte de baixo'], ['bottomColor', 'Cor de baixo'], ['build', 'Corpo'],
];

interface Props { name: string; look: Look; onChange: (l: Look) => void }

export function LookPreview({ name, look, onChange }: Props) {
  return (
    <>
      <Visor look={look} name={name} actor={{ back: 'baixo', front: 'espera' }} text={name.trim() || 'Quem é você?'} />
      <button type="button" className="btn" onClick={() => onChange({ ...randomLook(), shirt: look.shirt })}>Sortear outro boneco</button>
    </>
  );
}

export function LookEditor({ name, look, onChange }: Props) {
  const step = (part: LookPart, by: number) => onChange({ ...look, [part]: (look[part] + by + LOOK[part].length) % LOOK[part].length });
  return (
    <div className="knobs">
      {ROWS.map(([part, label]) => {
        const value: string = LOOK[part][look[part]];
        const color = value.startsWith('#');
        return (
          <div key={part} className="knob" role="group" aria-label={label}>
            <button type="button" className="btn" aria-label={`${label}: anterior`} onClick={() => step(part, -1)}>&lt;</button>
            <span className="grow"><small>{label}</small>{color ? <i style={{ background: value }} /> : value}</span>
            <button type="button" className="btn" aria-label={`${label}: próximo`} onClick={() => step(part, 1)}>&gt;</button>
          </div>
        );
      })}
      <label className="field">
        <span>Nas costas da camisa (até {SHIRT_MAX} letras)</span>
        <input value={look.shirt} onChange={(e) => onChange({ ...look, shirt: cleanShirt(e.target.value) })} placeholder={shirtText(name, { shirt: '' }) || 'Seu nome'} autoComplete="off" autoCapitalize="characters" />
      </label>
    </div>
  );
}
