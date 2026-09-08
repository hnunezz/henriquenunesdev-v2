import {
  siAngular,
  siTypescript,
  siJavascript,
  siHtml5,
  siSass,
  siTailwindcss,
  siNodedotjs,
  siNestjs,
  siDocker,
  siPostgresql,
  siPostman,
  siFigma,
  siApple,
  siClaude,
} from 'simple-icons';
import { TECH_LABELS } from './tech-list';

/** Minimal shape we need from a simple-icons entry. */
export interface TechIcon {
  /** 24x24 viewBox SVG path data. */
  path: string;
  /** Brand hex, no leading `#`. */
  hex: string;
}

export interface TechDef {
  label: string;
  icon: TechIcon;
}

const BY_LABEL: Record<string, TechIcon> = {
  Angular: siAngular,
  TypeScript: siTypescript,
  JavaScript: siJavascript,
  HTML5: siHtml5,
  Sass: siSass,
  'Tailwind CSS': siTailwindcss,
  'Node.js': siNodedotjs,
  NestJS: siNestjs,
  Docker: siDocker,
  PostgreSQL: siPostgresql,
  Postman: siPostman,
  Figma: siFigma,
  Apple: siApple,
  'Claude Code': siClaude,
};

/**
 * Brand-hex overrides where simple-icons' current value doesn't match how
 * we want the logo read: Angular in its classic red, Apple in white so it
 * stays visible instead of collapsing to near-black.
 */
const HEX_OVERRIDES: Record<string, string> = {
  Angular: 'DD0031',
  Apple: 'FFFFFF',
};

/** The stack shown in the /about tech cloud, ordered by {@link TECH_LABELS}. */
export const TECHS: TechDef[] = TECH_LABELS.map((label) => {
  const base = BY_LABEL[label];
  return { label, icon: { path: base.path, hex: HEX_OVERRIDES[label] ?? base.hex } };
});
