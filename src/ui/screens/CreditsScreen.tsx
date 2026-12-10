import { ScreenShell } from '../components/ScreenShell';

const CREDITS: { heading: string; lines: string[] }[] = [
  {
    heading: 'Game',
    lines: [
      'MISALIGNED is an original satirical strategy game.',
      'Brightpath Labs, HALCYON and every character in this game are fictional.',
    ],
  },
  {
    heading: 'Map data',
    lines: ['Natural Earth 1:110m country shapes (public domain), packaged by world-atlas.'],
  },
  {
    heading: 'Typefaces (SIL Open Font License)',
    lines: ['Nunito, Inter, IBM Plex Mono, Playfair Display, Source Serif 4, Caveat'],
  },
  {
    heading: 'Built with',
    lines: ['React, Zustand, d3-geo, topojson-client, Framer Motion, Vite and the Web Audio API.'],
  },
];

export function CreditsScreen() {
  return (
    <ScreenShell title="Credits">
      <div className="credits-list">
        {CREDITS.map((block) => (
          <section key={block.heading} className="card">
            <h2 className="credits-heading">{block.heading}</h2>
            {block.lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </section>
        ))}
      </div>
    </ScreenShell>
  );
}
