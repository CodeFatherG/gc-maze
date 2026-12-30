// No tag, a gift tag under the bow or one that hangs, as picture cards, and the name on it. The choice, and what became of the name, are
// announced politely.
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import { TAGS, type PresentColours, type Tag } from '../../domain/print-kit/index.ts';
import type { TagName as Name } from '../hooks/useTagName.ts';
import PictureCard, { pickerLegend } from './PictureCard.tsx';
import PictureColours from './PictureColours.tsx';
import TagName from './TagName.tsx';
import { PHONE, hint, visuallyHidden } from './styles.ts';

export default function TagPicker({ chosen, name, colours, announced, onChoose }: {
  chosen: Tag; name: Name; colours: PresentColours; announced: string; onChoose: (id: string) => void;
}) {
  return (
    <>
      <FormControl component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'block' }}>
        <FormLabel component="legend" id="tag-legend" sx={pickerLegend}>Choose a gift tag</FormLabel>
        <RadioGroup name="tag" aria-labelledby="tag-legend" value={chosen.id} onChange={(e) => onChoose(e.target.value)}
          sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.625rem', maxWidth: '48rem',
            [PHONE]: { gridTemplateColumns: '1fr', maxWidth: '15rem' } }}>
          <PictureColours red={colours.box.code} green={colours.ribbon.code}>
            {(filter) => TAGS.map((t) => (
              <PictureCard key={t.id} value={t.id} picture={t.picture} filter={filter} detail={t.detail}>{t.name}</PictureCard>
            ))}
          </PictureColours>
        </RadioGroup>
      </FormControl>
      <Box component="p" sx={hint}>Shown with the rosette bow.</Box>
      {chosen.id !== 'none' && <TagName name={name} />}
      <Box component="p" aria-live="polite" sx={visuallyHidden}>{announced}</Box>
    </>
  );
}
