// Step 1: the maze request. On a phone, the Generate bar stays fixed at the bottom and repeats the seed.
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import FormLabel from '@mui/material/FormLabel';
import OutlinedInput from '@mui/material/OutlinedInput';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';
import Button from '@mui/material/Button';
import StepHeading from './StepHeading.tsx';
import { PHONE, BAR_HEIGHT, c, card, hint } from './styles.ts';
import { ring } from '../theme/theme.ts';

export default function MazeStep({
  running, onRequest,
}: { running: boolean; onRequest: (seedText: string, search: boolean) => void }) {
  const [seed, setSeed] = useState('70');
  const [search, setSearch] = useState(true);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onRequest(seed, search);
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
      <Box component="form" noValidate onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div>
          <FormLabel
            htmlFor="seed"
            sx={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.45, mb: '0.5rem',
              color: 'text.primary', '&.Mui-focused': { color: 'text.primary' } }}
          >
            Seed
          </FormLabel>
          <OutlinedInput
            id="seed"
            name="seed"
            fullWidth
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            slotProps={{ input: { inputMode: 'numeric', autoComplete: 'off', 'aria-describedby': 'seed-hint' } }}
            sx={{
              fontSize: '1.25rem', fontWeight: 600, borderRadius: '8px', bgcolor: 'background.paper',
              color: 'text.primary', fontVariantNumeric: 'tabular-nums',
              '& .MuiOutlinedInput-input': { height: 48, p: '0 0.875rem', boxSizing: 'border-box' },
              '& .MuiOutlinedInput-notchedOutline, &:hover .MuiOutlinedInput-notchedOutline, &.Mui-focused .MuiOutlinedInput-notchedOutline':
                { borderColor: c('pine.fieldBorder'), borderWidth: '1px' },
            }}
          />
          <Box component="p" id="seed-hint" sx={hint}>
            Any whole number from 0 to 65535. The same seed always gives the same maze.
          </Box>
        </div>

        <Box component="p" sx={{ ...hint, m: 0 }}>
          Difficulty: Normal. At least 45 moves and 5 push-backs, and the first move is always a pull.
        </Box>

        <div>
          <FormControlLabel
            label="Find the next seed if this one is too easy"
            control={
              <Checkbox
                id="search"
                name="search"
                checked={search}
                onChange={(e) => setSearch(e.target.checked)}
                slotProps={{ input: { 'aria-describedby': 'search-hint' } }}
                sx={{ p: 0, color: c('pine.fieldBorder'), '&.Mui-checked': { color: 'primary.main' } }}
              />
            }
            sx={(theme) => ({
              display: 'flex', m: 0, gap: '0.75rem', minHeight: 44, cursor: 'pointer', borderRadius: '8px',
              '& .MuiFormControlLabel-label': { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.45 },
              '&:has(input:focus-visible)': ring(theme),
            })}
          />
          <Box component="p" id="search-hint" sx={hint}>Off: you get exactly this seed or a reason why not.</Box>
        </div>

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
            {`Seed ${seed.trim()}`}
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
