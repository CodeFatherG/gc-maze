// The occasion, which sets both print colours, and then either colour on its own. Choices are announced politely.
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import Paper from '@mui/material/Paper';
import Popper from '@mui/material/Popper';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import {
  OCCASIONS, capital, chooseColour, chooseFavourite, chooseOccasion, coloursFor, ownColour, type ColourChoice, type OccasionId,
  type PresentColours, type PrintColour,
} from '../../domain/print-kit/index.ts';
import { pickerLegend } from './PictureCard.tsx';
import { PHONE, c, hint, outlined, visuallyHidden } from './styles.ts';
import { ring } from '../theme/theme.ts';

/** A colour being dragged about changes many times a second. It is announced once it has stayed the same this long. */
const SETTLED_MS = 500;

/** One occasion: a radio button drawn as a card. */
function Card({ value, picture, ref, onPick, children }: {
  value: string; picture: ReactNode; ref?: Ref<HTMLLabelElement>;
  /** Also when it is the one already chosen, which changes nothing else. */
  onPick?: () => void; children: ReactNode;
}) {
  return (
    <Box component="label" ref={ref}
      sx={(theme) => ({
        display: 'flex', alignItems: 'center', gap: '5px', minHeight: 44, boxSizing: 'border-box', p: '4px 6px 4px 4px', border: '2px solid',
        borderColor: theme.vars.palette.pine.border, borderRadius: '12px', bgcolor: 'background.paper', cursor: 'pointer',
        fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.2,
        '&:has(input:checked)': { borderColor: theme.vars.palette.pine.chosenBow },
        '&:has(input:focus-visible)': { ...ring(theme), outlineColor: theme.vars.palette.pine.bowFocusRing },
      })}>
      <Radio value={value} size="small" slotProps={{ input: { onClick: onPick } }}
        sx={{ p: '2px', color: c('pine.fieldBorder'), '&.Mui-checked': { color: 'primary.main' } }} />
      {picture}
      <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Box>
    </Box>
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

/** A box of the colour, which opens the device's own colour picker, with the colour's name and code beside it. */
function ColourBox({ label, colour, onPick }: { label: string; colour: PrintColour; onPick: (colour: PrintColour) => void }) {
  const id = useId();
  const name = capital(colour.name).replace(` (${colour.code})`, ''); // the Maker's own colour has its code in its name
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: '0.75rem', alignItems: 'center' }}>
      <Box component="input" type="color" id={id} aria-describedby={`${id}-now`} value={colour.code.toLowerCase()}
        onChange={(e: { target: { value: string } }) => onPick(ownColour(e.target.value))}
        sx={{ gridRow: 'span 2', width: 56, height: 48, p: '4px', boxSizing: 'border-box', border: '1px solid', borderColor: c('pine.fieldBorder'),
          borderRadius: '10px', bgcolor: 'background.paper', cursor: 'pointer' }} />
      <Box component="label" htmlFor={id} sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{label}</Box>
      <Box component="span" id={`${id}-now`} sx={{ ...hint, overflowWrap: 'anywhere' }}>{`${name} ${colour.code}`}</Box>
    </Box>
  );
}

/**
 * Asks for the favourite colour, below the occasions so that each can still be picked. It leaves the focus and the rest of the page alone, so that the
 * arrow keys can go past the birthday, and closes once the Maker is busy elsewhere.
 */
function AskFavourite({ card, below, favourite, onPick, onClose }: {
  card: () => HTMLElement; below: () => HTMLElement; favourite: PrintColour; onPick: (colour: PrintColour) => void; onClose: () => void;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const latest = useRef({ card, onClose });
  useEffect(() => { latest.current = { card, onClose }; });
  useEffect(() => {
    const elsewhere = ({ target }: Event) => {
      const inside = [popup.current, latest.current.card()].some((part) => part?.contains(target as Node)); // events here come from the page
      if (!inside) latest.current.onClose();
    };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') done(); };
    document.addEventListener('pointerdown', elsewhere);
    document.addEventListener('focusin', elsewhere);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', elsewhere);
      document.removeEventListener('focusin', elsewhere);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  /** On a phone, the page keeps this much clear for its Generate bar. */
  const [barHeight] = useState(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0);
  /** Back to the birthday's card. */
  const done = () => {
    latest.current.card().querySelector('input')?.focus();
    latest.current.onClose();
  };
  return (
    <Popper open disablePortal ref={popup} anchorEl={below} placement="bottom-start" role="dialog" aria-label="Their favourite colour"
      modifiers={[{ name: 'offset', options: { offset: [0, 8] } }, { name: 'flip', options: { padding: { bottom: barHeight } } }]} sx={{ zIndex: 2, maxWidth: '100%' }}>
      <Paper elevation={6} sx={{ p: '1rem', borderRadius: '12px', border: '1px solid', borderColor: c('pine.fieldBorder'),
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem 1.25rem' }}>
        <ColourBox label="Their favourite colour" colour={favourite} onPick={onPick} />
        <Button variant="outlined" onClick={done} sx={{ ...outlined, minHeight: 44 }}>Done</Button>
      </Paper>
    </Popper>
  );
}

const bothIn = ({ colours: { box, ribbon } }: ColourChoice): string => `Box: ${box.name}. Ribbon and bow: ${ribbon.name}.`;

export default function ColourPicker({ choice, onChoose }: { choice: ColourChoice; onChoose: (choice: ColourChoice) => void }) {
  const legend = useId();
  const occasions = useRef<HTMLDivElement>(null);
  const birthday = useRef<HTMLLabelElement>(null);
  const [asking, setAsking] = useState(false);
  const [announced, setAnnounced] = useState('');
  const waiting = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(waiting.current), []);
  /** A newer choice drops an announcement still waiting. */
  const choose = (next: ColourChoice, said: string, wait: number) => {
    onChoose(next);
    window.clearTimeout(waiting.current);
    if (wait) waiting.current = window.setTimeout(() => setAnnounced(said), wait);
    else setAnnounced(said);
  };
  const pick = (of: keyof PresentColours, label: string) => (colour: PrintColour) =>
    choose(chooseColour(choice, of, colour), `${label}: ${colour.name}.`, SETTLED_MS);
  return (
    <Box sx={{ display: 'grid', gap: '1.25rem' }}>
      <Box ref={occasions} sx={{ position: 'relative', minWidth: 0 }}>
        <FormControl component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'block' }}>
          <FormLabel component="legend" id={legend} sx={pickerLegend}>What's the occasion?</FormLabel>
          <RadioGroup name="occasion" aria-labelledby={legend} value={choice.occasion}
            onChange={({ target: { value } }) => {
              const next = chooseOccasion(choice, value as OccasionId); // the cards are the occasions
              const asks = next.occasion === 'birthday' ? ' Next, their favourite colour.' : '';
              choose(next, `${OCCASIONS.find(({ id }) => id === value)!.name} chosen. ${bothIn(next)}${asks}`, 0);
            }}
            sx={{ display: 'grid', gap: '0.5rem', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              [PHONE]: { gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 9.5rem), 1fr))' } }}>
            {OCCASIONS.map((of) => (
              <Card key={of.id} value={of.id} picture={<Present colours={coloursFor(of, choice.favourite)} />}
                {...(of.id === 'birthday' && { ref: birthday, onPick: () => setAsking(true) })}>
                {of.name}
              </Card>
            ))}
          </RadioGroup>
        </FormControl>
        {asking && choice.occasion === 'birthday' && (
          <AskFavourite card={() => birthday.current!} below={() => occasions.current!} favourite={choice.favourite} onClose={() => setAsking(false)}
            onPick={(colour) => {
              const next = chooseFavourite(choice, colour);
              choose(next, `Favourite colour: ${colour.name}. ${bothIn(next)}`, SETTLED_MS);
            }} />
        )}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 16rem), 1fr))', gap: '1rem' }}>
        <ColourBox label="Box colour" colour={choice.colours.box} onPick={pick('box', 'Box colour')} />
        <ColourBox label="Ribbon and bow colour" colour={choice.colours.ribbon} onPick={pick('ribbon', 'Ribbon and bow colour')} />
      </Box>
      <Box component="p" sx={{ ...hint, m: 0 }}>
        The occasion picks both colours. Press a colour to change it.
        {choice.occasion === 'birthday' && ' Press Birthday again to change their favourite.'}
      </Box>
      <Box component="p" aria-live="polite" sx={visuallyHidden}>{announced}</Box>
    </Box>
  );
}
