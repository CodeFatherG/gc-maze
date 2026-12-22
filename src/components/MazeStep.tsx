// Step 1: the maze request. Two ways to ask, and using one clears the other: by difficulty (Easy, Normal or Hard fill in
// the moves and push-backs, which the Maker may change, never below Easy), which picks a random seed that fits; or by a
// typed seed, used as it is. Whether the maze is close to the numbers or has at least that many is a setting of its own,
// and so is how the seed is engraved. Opened from a link, the step starts with that maze's seed and label style.
// On a phone, the Generate bar stays fixed at the bottom and repeats what Generate will use.
import { useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import FormLabel from '@mui/material/FormLabel';
import OutlinedInput from '@mui/material/OutlinedInput';
import Button from '@mui/material/Button';
import ToggleButton from '@mui/material/ToggleButton';
import StepHeading from './StepHeading.tsx';
import { PHONE, BAR_HEIGHT, TONES, c, card, hint, message, visuallyHidden } from './styles.ts';
import { ring } from '../theme/theme.ts';
import { DEFAULT_LABEL_STYLE, LABEL_STYLES, type LabelStyle } from '../drawer/label.ts';
import { PRESETS, type Meaning, type Preset } from '../maze/difficulty.ts';
import { UNUSABLE_LINK, type OpenedLink } from '../session/link.ts';
import { checkNumbers, presetOf, rangeText } from '../session/session.ts';
import type { MazeChoice } from '../run/useMazeRun.ts';

const PRESET_NAMES: Record<Preset, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const MEANING_NAMES: Record<Meaning, string> = { close: 'Close to', 'at-least': 'At least' };
const LABEL_STYLE_NAMES: Record<LabelStyle, string> = { binary: 'Binary dots', hex: 'Hex', decimal: 'Decimal' };

const label = {
  display: 'block', fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.45, mb: '0.5rem',
  color: 'text.primary', '&.Mui-focused': { color: 'text.primary' },
};

const field = {
  fontSize: '1.25rem', fontWeight: 600, borderRadius: '8px', bgcolor: 'background.paper',
  color: 'text.primary', fontVariantNumeric: 'tabular-nums',
  '& .MuiOutlinedInput-input': { height: 48, p: '0 0.875rem', boxSizing: 'border-box' },
  '& .MuiOutlinedInput-notchedOutline, &:hover .MuiOutlinedInput-notchedOutline, &.Mui-focused .MuiOutlinedInput-notchedOutline':
    { borderColor: c('pine.fieldBorder'), borderWidth: '1px' },
  '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: c('problem.text'), borderWidth: '2px' },
};

const fieldError = { m: '0.375rem 0 0', fontSize: '0.8125rem', lineHeight: 1.45, fontWeight: 600, color: c('problem.text') };

/** One button of a choice, filled in when chosen. */
function Choice({ value, chosen, onChoose, children }: {
  value: string; chosen: boolean; onChoose: () => void; children: ReactNode;
}): ReactNode {
  return (
    <ToggleButton
      value={value}
      selected={chosen}
      onChange={onChoose}
      sx={(theme) => ({
        flex: '1 1 0', minHeight: 44, borderRadius: '10px', textTransform: 'none', fontSize: '0.9375rem',
        fontWeight: 700, lineHeight: 1.45, color: 'text.primary', bgcolor: 'background.paper',
        border: '1px solid', borderColor: c('pine.fieldBorder'),
        '&:hover': { bgcolor: c('pine.sunken') },
        '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'primary.main', color: 'primary.contrastText', borderColor: 'primary.main' },
        '&.Mui-focusVisible': ring(theme),
      })}
    >
      {children}
    </ToggleButton>
  );
}

/** One number: a label, a numeric field, and the refusal under it when there is one. */
function NumberField({ id, name, value, error, inputRef, onChange }: {
  id: string; name: string; value: string; error: string | null;
  inputRef: Ref<HTMLInputElement>; onChange: (value: string) => void;
}): ReactNode {
  const describedBy = `difficulty-range difficulty-hint${error ? ` ${id}-error` : ''}`;
  return (
    <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
      <FormLabel htmlFor={id} sx={label}>{name}</FormLabel>
      <OutlinedInput
        id={id}
        name={id}
        fullWidth
        value={value}
        error={Boolean(error)}
        inputRef={inputRef}
        onChange={(e) => onChange(e.target.value)}
        slotProps={{ input: { inputMode: 'numeric', autoComplete: 'off', 'aria-describedby': describedBy,
          'aria-invalid': error ? 'true' : undefined } }}
        sx={field}
      />
      {error && <Box component="p" id={`${id}-error`} sx={fieldError}>{error}</Box>}
    </Box>
  );
}

export default function MazeStep({
  link, running, onRequest,
}: { link: OpenedLink; running: boolean; onRequest: (choice: MazeChoice, labelStyle: LabelStyle) => void }) {
  const linked = link.kind === 'maze' ? link : null;
  const [seed, setSeed] = useState(linked ? String(linked.seed) : '');
  const [moves, setMoves] = useState(linked ? '' : String(PRESETS.normal.moves));
  const [pushes, setPushes] = useState(linked ? '' : String(PRESETS.normal.pushes));
  const [meaning, setMeaning] = useState<Meaning>('close');
  const [labelStyle, setLabelStyle] = useState<LabelStyle>(linked?.labelStyle ?? DEFAULT_LABEL_STYLE);
  const [badLink, setBadLink] = useState(link.kind === 'unusable');
  const [errors, setErrors] = useState<{ moves: string | null; pushes: string | null }>({ moves: null, pushes: null });
  const [cleared, setCleared] = useState('');
  const movesRef = useRef<HTMLInputElement>(null);
  const pushesRef = useRef<HTMLInputElement>(null);

  const preset = presetOf(moves, pushes);
  const difficultySet = Boolean(moves.trim() || pushes.trim());
  const difficultyEcho = `${preset ? PRESET_NAMES[preset] : 'Custom'}${meaning === 'at-least' ? ', at least' : ''}`;
  const echo = seed.trim() ? `Seed ${seed.trim()}` : difficultySet ? difficultyEcho : '';

  /**
   * Say politely that a side was cleared. The text is emptied first and set a moment later, so the same message
   * is announced again the next time it happens.
   */
  const announce = (text: string) => {
    setCleared('');
    setTimeout(() => setCleared(text), 100);
  };
  /** Using the difficulty side empties the seed (announced only if it held something). */
  const leaveSeed = () => {
    if (!seed) return;
    setSeed('');
    if (seed.trim()) announce('Seed cleared.');
  };
  const choosePreset = (name: Preset) => {
    leaveSeed();
    setMoves(String(PRESETS[name].moves));
    setPushes(String(PRESETS[name].pushes));
    setErrors({ moves: null, pushes: null });
  };
  const typeSeed = (value: string) => {
    setSeed(value);
    if (value.trim() && difficultySet) {
      setMoves('');
      setPushes('');
      setErrors({ moves: null, pushes: null });
      announce('Difficulty cleared.');
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBadLink(false); // the Maker has moved on from the link, even if this press is refused
    if (seed.trim()) return onRequest({ by: 'seed', seedText: seed }, labelStyle);
    if (!difficultySet) return onRequest({ by: 'nothing' }, labelStyle);
    const check = checkNumbers(moves, pushes);
    setErrors({ moves: check.moves, pushes: check.pushes });
    if (!check.size) {
      (check.moves ? movesRef : pushesRef).current?.focus();
      return;
    }
    onRequest({ by: 'difficulty', difficulty: { ...check.size, meaning } }, labelStyle);
  };

  return (
    <Card
      component="section"
      id="step-maze"
      aria-labelledby="step-maze-title"
      sx={{ ...card, scrollMarginTop: '1rem', flex: '1 1 22rem', maxWidth: '26rem',
        [PHONE]: { ...card[PHONE], maxWidth: 'none', scrollMarginTop: '0.5rem' } }}
    >
      <StepHeading id="step-maze-title" n="1">Your maze</StepHeading>
      {badLink && (
        <Alert icon={false} data-tone="notice" sx={{ ...message, ...TONES.notice, mb: '1.25rem' }}>{UNUSABLE_LINK}</Alert>
      )}
      <Box component="form" noValidate onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <Box role="group" aria-labelledby="difficulty-label" sx={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Box>
            <Box component="span" id="difficulty-label" sx={{ ...label, mb: '0.5rem' }}>Difficulty</Box>
            <Box sx={{ display: 'flex', gap: '0.5rem' }}>
              {(Object.keys(PRESETS) as Preset[]).map((name) => (
                <Choice key={name} value={name} chosen={preset === name} onChoose={() => choosePreset(name)}>
                  {PRESET_NAMES[name]}
                </Choice>
              ))}
            </Box>
          </Box>
          <Box role="group" aria-label="What the numbers mean" sx={{ display: 'flex', gap: '0.5rem' }}>
            {(Object.keys(MEANING_NAMES) as Meaning[]).map((name) => (
              <Choice key={name} value={name} chosen={meaning === name} onChoose={() => setMeaning(name)}>
                {MEANING_NAMES[name]}
              </Choice>
            ))}
          </Box>
          <Box sx={{ display: 'flex', gap: '0.75rem' }}>
            <NumberField id="moves" name="Moves" value={moves} error={errors.moves} inputRef={movesRef}
              onChange={(v) => { leaveSeed(); setMoves(v); setErrors((e) => ({ ...e, moves: null })); }} />
            <NumberField id="pushes" name="Push-backs" value={pushes} error={errors.pushes} inputRef={pushesRef}
              onChange={(v) => { leaveSeed(); setPushes(v); setErrors((e) => ({ ...e, pushes: null })); }} />
          </Box>
          <Box component="p" id="difficulty-range" data-testid="difficulty-range" aria-live="polite"
            sx={{ m: 0, fontSize: '0.9375rem', lineHeight: 1.45, fontWeight: 600 }}>
            {seed.trim() ? '' : rangeText(moves, pushes, meaning)}
          </Box>
          <Box component="p" id="difficulty-hint" sx={{ ...hint, m: 0 }}>
            Neither can be lower than Easy's {PRESETS.easy.moves} moves and {PRESETS.easy.pushes} push-backs. Generate picks a random seed that fits.
          </Box>
        </Box>

        <Box aria-hidden="true" sx={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'text.secondary',
          fontSize: '0.875rem', fontWeight: 600, '&::before, &::after': { content: '""', flex: 1, borderTop: '1px solid',
            borderColor: c('pine.border') } }}>
          or
        </Box>

        <div>
          <FormLabel htmlFor="seed" sx={label}>Seed</FormLabel>
          <OutlinedInput
            id="seed"
            name="seed"
            fullWidth
            value={seed}
            onChange={(e) => typeSeed(e.target.value)}
            slotProps={{ input: { inputMode: 'numeric', autoComplete: 'off', 'aria-describedby': 'seed-hint' } }}
            sx={field}
          />
          <Box component="p" id="seed-hint" sx={hint}>
            Any whole number from 0 to 65535. The same seed always gives the same maze, with no difficulty check.
          </Box>
        </div>

        <div role="group" aria-labelledby="label-style-label" aria-describedby="label-style-hint">
          <Box component="span" id="label-style-label" sx={label}>Seed label</Box>
          {/* Widths follow the names, so "Binary dots" stays on one line. */}
          <Box sx={{ display: 'flex', gap: '0.5rem', '& > button': { flex: '1 1 auto' } }}>
            {LABEL_STYLES.map((name) => (
              <Choice key={name} value={name} chosen={labelStyle === name} onChoose={() => setLabelStyle(name)}>
                {LABEL_STYLE_NAMES[name]}
              </Choice>
            ))}
          </Box>
          <Box component="p" id="label-style-hint" sx={hint}>
            Engraved behind the front panel. It shows after the first pull.
          </Box>
        </div>

        <Box component="p" aria-live="polite" sx={{ ...visuallyHidden, m: 0 }}>{cleared}</Box>

        <Box
          className="generate-bar"
          sx={(theme) => ({
            display: 'flex', alignItems: 'center', gap: '0.75rem',
            // A disabled MUI button ignores the pointer, so the bar shows the busy cursor during a run.
            cursor: running ? 'progress' : 'auto',
            [PHONE]: {
              position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, minHeight: BAR_HEIGHT,
              p: '0.75rem 1rem 1.25rem', bgcolor: 'background.paper', borderTop: '1px solid',
              borderColor: theme.vars.palette.pine.border, boxShadow: `0 -4px 12px ${theme.vars.palette.pine.shadow}`,
            },
          })}
        >
          <Box
            component="span"
            aria-hidden="true"
            sx={{ display: 'none', [PHONE]: { display: 'block', flex: 1, minWidth: 0, overflow: 'hidden',
              textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.875rem', fontWeight: 700 } }}
          >
            {echo}
          </Box>
          <Button
            type="submit"
            variant="contained"
            disabled={running}
            disableElevation
            fullWidth
            sx={{
              minHeight: 56, px: '1.5rem', borderRadius: '12px', fontSize: '1.0625rem', fontWeight: 700,
              lineHeight: 1.45, transition: 'none',
              '&:hover': { bgcolor: 'primary.dark' },
              '&.Mui-disabled': { bgcolor: 'primary.main', color: 'primary.contrastText', opacity: 0.6 },
              [PHONE]: { flex: 'none', width: 'auto', minHeight: 52 },
            }}
          >
            Generate maze
          </Button>
        </Box>
      </Box>
    </Card>
  );
}
