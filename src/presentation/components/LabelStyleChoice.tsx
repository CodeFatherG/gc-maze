// How the seed is engraved. Chosen before a maze, it is used by the next Generate; with a maze shown, it remakes that
// maze's drawer.
import Box from '@mui/material/Box';
import Choice from './Choice.tsx';
import { LARGER_TEXT_PHONE, hint, label } from './styles.ts';
import { LABEL_STYLES, LABEL_STYLE_NAMES, type LabelStyle } from '../../domain/maker-session/index.ts';

export default function LabelStyleChoice({ chosen, busy, mazeShown, onChoose }: {
  chosen: LabelStyle; busy: boolean; mazeShown: boolean; onChoose: (style: LabelStyle) => void;
}) {
  return (
    <div role="group" aria-labelledby="label-style-label" aria-describedby="label-style-hint">
      <Box component="span" id="label-style-label" sx={label}>Seed label</Box>
      {/* Widths follow the names, so "Binary dots" stays on one line. Where the row is tight, such as at 320 px, it breaks over two. */}
      <Box sx={{ display: 'flex', gap: '0.5rem', maxWidth: '23rem', '& > button': { flex: '1 1 auto' },
        [LARGER_TEXT_PHONE]: { flexWrap: 'wrap' } }}>
        {LABEL_STYLES.map((name) => (
          <Choice key={name} value={name} chosen={chosen === name} busy={busy} onChoose={() => onChoose(name)}>
            {LABEL_STYLE_NAMES[name]}
          </Choice>
        ))}
      </Box>
      <Box component="p" id="label-style-hint" sx={hint}>
        Engraved behind the front panel. It shows once the drawer is pulled out a little.
        {mazeShown && ' Choosing another style keeps this maze and remakes its drawer.'}
      </Box>
    </div>
  );
}
