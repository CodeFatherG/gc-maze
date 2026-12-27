// The occasion, which sets both print colours, and then either colour on its own. Choices are announced politely.
import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import {
  NAMED_COLOURS, OCCASIONS, capital, chooseColour, chooseFavourite, chooseOccasion, coloursFor, ownColour, type ColourChoice, type OccasionId,
  type PresentColours, type PrintColour,
} from '../../domain/print-kit/index.ts';
import { pickerLegend } from './PictureCard.tsx';
import Swatch from './Swatch.tsx';
import { PHONE, c, hint, visuallyHidden, type SxObject } from './styles.ts';
import { ring } from '../theme/theme.ts';

/** A colour being dragged about changes many times a second. It is announced once it has stayed the same this long. */
const SETTLED_MS = 500;

/** One option: a radio button drawn as a chip, with a small picture of what it stands for. */
function Chip({ value, picture, children }: { value: string; picture?: ReactNode; children: ReactNode }) {
  return (
    <Box component="label"
      sx={(theme) => ({
        display: 'flex', alignItems: 'center', gap: '5px', minHeight: 44, boxSizing: 'border-box', p: '4px 6px 4px 4px', border: '2px solid',
        borderColor: theme.vars.palette.pine.border, borderRadius: '12px', bgcolor: 'background.paper', cursor: 'pointer',
        fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.2,
        '&:has(input:checked)': { borderColor: theme.vars.palette.pine.chosenBow },
        '&:has(input:focus-visible)': { ...ring(theme), outlineColor: theme.vars.palette.pine.bowFocusRing },
      })}>
      <Radio value={value} size="small" sx={{ p: '2px', color: c('pine.fieldBorder'), '&.Mui-checked': { color: 'primary.main' } }} />
      {picture}
      <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Box>
    </Box>
  );
}

/** As many columns of at least this width as fit. */
const fitting = (width: string) => ({ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${width}), 1fr))` });

/** A named set of chips. */
function Chips({ legend, value, columns, onChoose, children }: {
  legend: string; value: string; columns: SxObject; onChoose: (value: string) => void; children: ReactNode;
}) {
  const id = useId();
  return (
    <FormControl component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'block' }}>
      <FormLabel component="legend" id={id} sx={pickerLegend}>{legend}</FormLabel>
      <RadioGroup name={id} aria-labelledby={id} value={value} onChange={(e) => onChoose(e.target.value)}
        sx={{ display: 'grid', gap: '0.5rem', ...columns }}>
        {children}
      </RadioGroup>
    </FormControl>
  );
}

/** A small present in these colours. */
function Present({ colours: { box, ribbon } }: { colours: PresentColours }) {
  return (
    <Box component="svg" viewBox="0 0 28 28" aria-hidden="true" sx={{ width: 24, height: 24, flex: 'none', stroke: c('pine.fieldBorder') }}>
      <rect x="2" y="9" width="24" height="17" rx="2" fill={box.code} />
      <path d="M11.5 9h5v17h-5zM14 9C9 9 6 7 7 4s6-1 7 5c1-6 6-8 7-5s-2 5-7 5z" fill={ribbon.code} />
    </Box>
  );
}

const OWN = 'own';

/** A named colour, or any other. `onPick` says whether the Maker may still be dragging it about. */
function ColourChips({ legend, of, chosen, onPick }: {
  legend: string; of: 'favourite' | 'box' | 'ribbon and bow'; chosen: PrintColour; onPick: (colour: PrintColour, dragging: boolean) => void;
}) {
  const input = useId();
  const own = !NAMED_COLOURS.includes(chosen);
  const choose = (value: string) => {
    const colour = NAMED_COLOURS.find(({ name }) => name === value);
    onPick(colour ?? ownColour(chosen.code), !colour);
  };
  return (
    <div>
      <Chips legend={legend} value={own ? OWN : chosen.name} columns={fitting('8.25rem')} onChoose={choose}>
        {NAMED_COLOURS.map((colour) => (
          <Chip key={colour.name} value={colour.name} picture={<Swatch colour={colour} size={20} />}>{capital(colour.name)}</Chip>
        ))}
        <Chip value={OWN}>Your own colour</Chip>
      </Chips>
      {own && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem 0.75rem', mt: '0.75rem', fontSize: '0.875rem' }}>
          <Box component="label" htmlFor={input} sx={{ fontWeight: 600 }}>{`Your own ${of} colour`}</Box>
          <Box component="input" type="color" id={input} value={chosen.code.toLowerCase()}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onPick(ownColour(e.target.value), true)}
            sx={{ width: 64, height: 44, p: '4px', boxSizing: 'border-box', border: '1px solid', borderColor: c('pine.fieldBorder'),
              borderRadius: '10px', bgcolor: 'background.paper', cursor: 'pointer' }} />
          <span>{chosen.code}</span>
        </Box>
      )}
    </div>
  );
}

const bothIn = ({ colours: { box, ribbon } }: ColourChoice): string => `Box: ${box.name}. Ribbon and bow: ${ribbon.name}.`;

export default function ColourPicker({ choice, onChoose }: { choice: ColourChoice; onChoose: (choice: ColourChoice) => void }) {
  const [announced, setAnnounced] = useState('');
  const waiting = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(waiting.current), []);
  /** A newer choice drops an announcement still waiting. */
  const choose = (next: ColourChoice, said: string, dragging = false) => {
    onChoose(next);
    window.clearTimeout(waiting.current);
    if (dragging) waiting.current = window.setTimeout(() => setAnnounced(said), SETTLED_MS);
    else setAnnounced(said);
  };
  const pickFor = (of: keyof PresentColours, called: string) => (colour: PrintColour, dragging: boolean) =>
    choose(chooseColour(choice, of, colour), `${called}: ${colour.name}.`, dragging);
  return (
    <Box sx={{ display: 'grid', gap: '1.5rem' }}>
      <Chips legend="What's the occasion?" value={choice.occasion}
        columns={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', [PHONE]: fitting('9.5rem') }} onChoose={(id) => {
        const next = chooseOccasion(choice, id as OccasionId); // the chips are the occasions
        choose(next, `${OCCASIONS.find((of) => of.id === id)!.name} chosen. ${bothIn(next)}`);
      }}>
        {OCCASIONS.map((of) => (
          <Chip key={of.id} value={of.id} picture={<Present colours={coloursFor(of, choice.favourite)} />}>{of.name}</Chip>
        ))}
      </Chips>
      {choice.occasion === 'birthday' && (
        <ColourChips legend="Their favourite colour" of="favourite" chosen={choice.favourite} onPick={(colour, dragging) => {
          const next = chooseFavourite(choice, colour);
          choose(next, `Favourite colour: ${colour.name}. ${bothIn(next)}`, dragging);
        }} />
      )}
      <Box component="p" sx={{ ...hint, m: 0 }}>The occasion picks both colours. Change either one to suit the present or the filament you have.</Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 24rem), 1fr))', gap: '1.5rem' }}>
        <ColourChips legend="Box colour" of="box" chosen={choice.colours.box} onPick={pickFor('box', 'Box colour')} />
        <ColourChips legend="Ribbon and bow colour" of="ribbon and bow" chosen={choice.colours.ribbon} onPick={pickFor('ribbon', 'Ribbon and bow colour')} />
      </Box>
      <Box component="p" aria-live="polite" sx={visuallyHidden}>{announced}</Box>
    </Box>
  );
}
