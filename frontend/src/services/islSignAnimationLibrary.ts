/**
 * islSignAnimationLibrary.ts
 * MOUNAM Two-Hand Indian Sign Language (ISL) Animation Repository
 * Complete anatomical two-hand keyframed sequences based on ISLRTC standards.
 */

import {
  HandPoseState,
  DEFAULT_REST_POSE_LEFT,
  DEFAULT_REST_POSE_RIGHT,
} from './threeHandModel';

export interface TwoHandKeyframe {
  timeMs: number; // Milliseconds from start of this sign
  left: Partial<HandPoseState>;
  right: Partial<HandPoseState>;
  label?: string;
}

export interface ISLSignAnimation {
  id: string;
  name: string;
  islGloss: string;
  category: 'phrase' | 'word' | 'fingerspelling';
  durationMs: number;
  description: string;
  keyframes: TwoHandKeyframe[];
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. ISL CORE PHRASES & WORDS ANIMATIONS (TWO-HANDED)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 1. HELLO (ISL Standard)
 * Right hand raises to temple in an open B-palm, fingers together, thumb tucked,
 * then moves forward and outward in an open welcoming arc. Left hand remains
 * respectfully poised at mid-torso.
 */
export const SIGN_HELLO: ISLSignAnimation = {
  id: 'isl_hello',
  name: 'Hello',
  islGloss: 'HELLO',
  category: 'phrase',
  durationMs: 2400,
  description: 'Right hand at temple in B-palm moves outward in a respectful welcoming arc.',
  keyframes: [
    // 0ms: Ready rest pose
    {
      timeMs: 0,
      left: { ...DEFAULT_REST_POSE_LEFT, position: [-0.65, -0.4, 0] },
      right: { ...DEFAULT_REST_POSE_RIGHT, position: [0.65, -0.4, 0] },
      label: 'Initial Stance',
    },
    // 600ms: Right hand rises to temple, open flat palm facing left/forward
    {
      timeMs: 600,
      left: {
        position: [-0.55, -0.3, 0.1],
        rotation: [-0.2, 0.2, -0.1],
        thumb: [0.2, 0.2, 0.1],
        index: [0.15, 0.2, 0.15],
        middle: [0.15, 0.2, 0.15],
        ring: [0.2, 0.2, 0.15],
        pinky: [0.2, 0.2, 0.15],
        spread: [-0.1, 0, 0, 0, 0],
      },
      right: {
        position: [0.45, 0.75, 0.25],
        rotation: [-0.1, -0.45, 0.35],
        wristFlex: [0.2, -0.1],
        thumb: [0.4, 0.1, 0.1], // tucked against palm
        index: [0.05, 0.05, 0.05], // straight fingers
        middle: [0.05, 0.05, 0.05],
        ring: [0.05, 0.05, 0.05],
        pinky: [0.05, 0.05, 0.05],
        spread: [0.1, 0.02, 0, -0.02, -0.05], // fingers together
        thumbOpposition: 0.6,
      },
      label: 'Hand at Temple (Salute origin)',
    },
    // 1400ms: Right hand sweeps smoothly outward and forward in greeting arc
    {
      timeMs: 1400,
      left: {
        position: [-0.55, -0.25, 0.12],
        rotation: [-0.25, 0.25, -0.1],
      },
      right: {
        position: [0.85, 0.55, 0.45],
        rotation: [-0.3, -0.15, 0.1],
        wristFlex: [0.1, 0.05],
        thumb: [0.2, 0.1, 0.05],
        index: [0.05, 0.05, 0.05],
        middle: [0.05, 0.05, 0.05],
        ring: [0.05, 0.05, 0.05],
        pinky: [0.05, 0.05, 0.05],
        spread: [0.35, 0.12, 0.02, -0.08, -0.18], // relaxed open palm
        thumbOpposition: 0.2,
      },
      label: 'Welcoming Outward Arc',
    },
    // 2400ms: Return to natural rest
    {
      timeMs: 2400,
      left: DEFAULT_REST_POSE_LEFT,
      right: DEFAULT_REST_POSE_RIGHT,
      label: 'Return to Rest',
    },
  ],
};

/**
 * 2. THANK YOU (ISL Standard)
 * Both hands with flat open palms start near the chest/lips,
 * then move forward and slightly downward toward the listener with open palms.
 */
export const SIGN_THANK_YOU: ISLSignAnimation = {
  id: 'isl_thank_you',
  name: 'Thank You',
  islGloss: 'THANK-YOU',
  category: 'phrase',
  durationMs: 2600,
  description: 'Both flat hands with open palms move from chest forward toward viewer in gratitude.',
  keyframes: [
    // 0ms: Initial rest
    {
      timeMs: 0,
      left: DEFAULT_REST_POSE_LEFT,
      right: DEFAULT_REST_POSE_RIGHT,
      label: 'Initial Stance',
    },
    // 600ms: Both hands rise to chest/chin level, flat open palms facing inward
    {
      timeMs: 600,
      left: {
        position: [-0.28, 0.35, 0.28],
        rotation: [-0.55, 0.3, -0.25],
        wristFlex: [-0.25, 0.1],
        thumb: [0.2, 0.1, 0.05],
        index: [0.08, 0.08, 0.05],
        middle: [0.08, 0.08, 0.05],
        ring: [0.08, 0.08, 0.05],
        pinky: [0.08, 0.08, 0.05],
        spread: [-0.15, -0.02, 0, 0.02, 0.05],
        thumbOpposition: 0.2,
      },
      right: {
        position: [0.28, 0.35, 0.28],
        rotation: [-0.55, -0.3, 0.25],
        wristFlex: [-0.25, -0.1],
        thumb: [0.2, 0.1, 0.05],
        index: [0.08, 0.08, 0.05],
        middle: [0.08, 0.08, 0.05],
        ring: [0.08, 0.08, 0.05],
        pinky: [0.08, 0.08, 0.05],
        spread: [0.15, 0.02, 0, -0.02, -0.05],
        thumbOpposition: 0.2,
      },
      label: 'Palms near Chest / Chin',
    },
    // 1500ms: Both hands sweep gracefully forward toward recipient, palms up
    {
      timeMs: 1500,
      left: {
        position: [-0.42, 0.05, 0.65],
        rotation: [-0.1, 0.15, -0.4],
        wristFlex: [0.15, 0.1],
        thumb: [0.15, 0.05, 0.05],
        index: [0.05, 0.05, 0.05],
        middle: [0.05, 0.05, 0.05],
        ring: [0.05, 0.05, 0.05],
        pinky: [0.05, 0.05, 0.05],
        spread: [-0.25, -0.06, 0, 0.06, 0.15],
        thumbOpposition: 0.1,
      },
      right: {
        position: [0.42, 0.05, 0.65],
        rotation: [-0.1, -0.15, 0.4],
        wristFlex: [0.15, -0.1],
        thumb: [0.15, 0.05, 0.05],
        index: [0.05, 0.05, 0.05],
        middle: [0.05, 0.05, 0.05],
        ring: [0.05, 0.05, 0.05],
        pinky: [0.05, 0.05, 0.05],
        spread: [0.25, 0.06, 0, -0.06, -0.15],
        thumbOpposition: 0.1,
      },
      label: 'Offering Gratitude Forward',
    },
    // 2600ms: Smooth return to rest
    {
      timeMs: 2600,
      left: DEFAULT_REST_POSE_LEFT,
      right: DEFAULT_REST_POSE_RIGHT,
      label: 'Return to Rest',
    },
  ],
};

/**
 * 3. HOW ARE YOU? (ISL Standard)
 * Phase 1: Right hand points toward viewer (YOU).
 * Phase 2: Both hands open with palms facing upward at mid-torso, lifting slightly
 * in an inquiring double motion (HOW / YOUR CONDITION?).
 */
export const SIGN_HOW_ARE_YOU: ISLSignAnimation = {
  id: 'isl_how_are_you',
  name: 'How Are You?',
  islGloss: 'YOU HOW?',
  category: 'phrase',
  durationMs: 3200,
  description: 'Point toward viewer (YOU), then open both palms upward in an inquiring lift (HOW?).',
  keyframes: [
    // 0ms: Initial rest
    {
      timeMs: 0,
      left: DEFAULT_REST_POSE_LEFT,
      right: DEFAULT_REST_POSE_RIGHT,
      label: 'Initial Stance',
    },
    // 600ms: Right hand points forward (YOU)
    {
      timeMs: 600,
      left: {
        position: [-0.55, -0.3, 0.1],
        rotation: [-0.2, 0.2, -0.1],
      },
      right: {
        position: [0.25, 0.2, 0.6],
        rotation: [-0.2, -0.1, 0.1],
        wristFlex: [0.05, 0],
        thumb: [0.6, 0.6, 0.3], // thumb resting against middle
        index: [0.02, 0.02, 0.02], // pointing forward
        middle: [1.3, 1.3, 1.1], // curled closed
        ring: [1.3, 1.3, 1.1],
        pinky: [1.3, 1.3, 1.1],
        spread: [0.1, 0, 0, 0, 0],
        thumbOpposition: 0.8,
      },
      label: 'Point to Viewer (YOU)',
    },
    // 1300ms: Transition: Both hands move to center, opening palms upward
    {
      timeMs: 1300,
      left: {
        position: [-0.35, 0.05, 0.35],
        rotation: [0.15, 0.2, -0.5],
        wristFlex: [0.2, 0.1],
        thumb: [0.1, 0.1, 0.05],
        index: [0.1, 0.15, 0.1],
        middle: [0.1, 0.15, 0.1],
        ring: [0.1, 0.15, 0.1],
        pinky: [0.1, 0.15, 0.1],
        spread: [-0.2, -0.05, 0, 0.05, 0.15],
      },
      right: {
        position: [0.35, 0.05, 0.35],
        rotation: [0.15, -0.2, 0.5],
        wristFlex: [0.2, -0.1],
        thumb: [0.1, 0.1, 0.05],
        index: [0.1, 0.15, 0.1],
        middle: [0.1, 0.15, 0.1],
        ring: [0.1, 0.15, 0.1],
        pinky: [0.1, 0.15, 0.1],
        spread: [0.2, 0.05, 0, -0.05, -0.15],
      },
      label: 'Palms Open Upward (HOW 1)',
    },
    // 1900ms: Double questioning lift motion
    {
      timeMs: 1900,
      left: {
        position: [-0.38, 0.2, 0.45],
        rotation: [0.2, 0.25, -0.55],
        wristFlex: [0.25, 0.1],
      },
      right: {
        position: [0.38, 0.2, 0.45],
        rotation: [0.2, -0.25, 0.55],
        wristFlex: [0.25, -0.1],
      },
      label: 'Inquiring Lift (HOW 2)',
    },
    // 3200ms: Return to rest
    {
      timeMs: 3200,
      left: DEFAULT_REST_POSE_LEFT,
      right: DEFAULT_REST_POSE_RIGHT,
      label: 'Return to Rest',
    },
  ],
};

/**
 * 4. I NEED WATER (ISL Standard)
 * Phase 1: Right hand points to self (ME).
 * Phase 2: Right hand forms 'W' handshape (Index, Middle, Ring up) or cupped hand tipping to chin/lips (WATER).
 * Phase 3: Hooked index finger downward (NEED).
 */
export const SIGN_I_NEED_WATER: ISLSignAnimation = {
  id: 'isl_i_need_water',
  name: 'I Need Water',
  islGloss: 'ME WATER NEED',
  category: 'phrase',
  durationMs: 3400,
  description: 'Point to self (ME), 3-finger W tipped at chin (WATER), then hooked index downward (NEED).',
  keyframes: [
    // 0ms: Initial rest
    {
      timeMs: 0,
      left: DEFAULT_REST_POSE_LEFT,
      right: DEFAULT_REST_POSE_RIGHT,
      label: 'Initial Stance',
    },
    // 500ms: Point to self (ME)
    {
      timeMs: 500,
      left: { position: [-0.55, -0.3, 0.1] },
      right: {
        position: [0.08, 0.15, 0.25],
        rotation: [0.4, -0.4, 0.8],
        wristFlex: [-0.2, 0],
        thumb: [0.6, 0.6, 0.3],
        index: [0.05, 0.05, 0.05], // points at chest
        middle: [1.3, 1.3, 1.1],
        ring: [1.3, 1.3, 1.1],
        pinky: [1.3, 1.3, 1.1],
      },
      label: 'Point to Chest (ME)',
    },
    // 1200ms: WATER: 'W' shape (Index, Middle, Ring extended upright) near chin
    {
      timeMs: 1200,
      left: {
        position: [-0.45, -0.1, 0.2],
        rotation: [-0.15, 0.25, -0.2],
        wristFlex: [0.1, 0],
      },
      right: {
        position: [0.18, 0.65, 0.3],
        rotation: [-0.2, -0.1, 0.15],
        wristFlex: [0.1, 0],
        thumb: [0.9, 0.8, 0.6], // thumb holds pinky
        index: [0.05, 0.05, 0.05], // W extended upright
        middle: [0.05, 0.05, 0.05],
        ring: [0.05, 0.05, 0.05],
        pinky: [1.3, 1.3, 1.1], // pinky bent
        spread: [0.1, 0.15, 0, -0.15, -0.1],
        thumbOpposition: 0.9,
      },
      label: 'W Handshape at Chin (WATER 1)',
    },
    // 1800ms: Tap chin twice
    {
      timeMs: 1800,
      left: { position: [-0.45, -0.1, 0.2] },
      right: {
        position: [0.12, 0.62, 0.22],
        rotation: [-0.25, -0.05, 0.1],
        wristFlex: [0.15, 0],
      },
      label: 'Chin Tap (WATER 2)',
    },
    // 2500ms: NEED: Hooked index finger downward firmly
    {
      timeMs: 2500,
      left: { position: [-0.48, -0.18, 0.22] },
      right: {
        position: [0.28, 0.1, 0.45],
        rotation: [0.35, -0.1, 0.1],
        wristFlex: [0.3, 0],
        thumb: [0.7, 0.6, 0.4],
        index: [0.85, 1.25, 0.85], // hooked curved index
        middle: [1.3, 1.3, 1.1],
        ring: [1.3, 1.3, 1.1],
        pinky: [1.3, 1.3, 1.1],
      },
      label: 'Hooked Downward (NEED)',
    },
    // 3400ms: Return to rest
    {
      timeMs: 3400,
      left: DEFAULT_REST_POSE_LEFT,
      right: DEFAULT_REST_POSE_RIGHT,
      label: 'Return to Rest',
    },
  ],
};

/**
 * 5. PLEASE HELP ME (ISL Standard)
 * Phase 1: Flat hand circles gently on chest (PLEASE).
 * Phase 2: Left hand flat palm upward at chest level (support platform).
 * Right hand forms fist with thumb upright placed onto left flat palm,
 * and BOTH hands move upward and in towards the chest ("HELP ME").
 */
export const SIGN_PLEASE_HELP_ME: ISLSignAnimation = {
  id: 'isl_please_help_me',
  name: 'Please Help Me',
  islGloss: 'PLEASE HELP ME',
  category: 'phrase',
  durationMs: 3600,
  description: 'Chest circle (PLEASE), then thumb-up fist lifted on flat palm toward body (HELP ME).',
  keyframes: [
    // 0ms: Initial rest
    {
      timeMs: 0,
      left: DEFAULT_REST_POSE_LEFT,
      right: DEFAULT_REST_POSE_RIGHT,
      label: 'Initial Stance',
    },
    // 600ms: PLEASE: Right flat hand circles on chest
    {
      timeMs: 600,
      left: { position: [-0.55, -0.3, 0.1] },
      right: {
        position: [0.05, 0.32, 0.25],
        rotation: [-0.65, 0, 0.3],
        wristFlex: [-0.2, 0],
        thumb: [0.2, 0.1, 0.05],
        index: [0.05, 0.05, 0.05],
        middle: [0.05, 0.05, 0.05],
        ring: [0.05, 0.05, 0.05],
        pinky: [0.05, 0.05, 0.05],
        spread: [0.15, 0.02, 0, -0.02, -0.05],
      },
      label: 'Circular Rub on Chest (PLEASE)',
    },
    // 1400ms: HELP SETUP: Left hand flat palm up; Right hand fist with thumb upright above it
    {
      timeMs: 1400,
      left: {
        position: [-0.05, 0.05, 0.38],
        rotation: [0.15, 0.1, -0.65], // horizontal flat palm facing upward
        wristFlex: [0.25, 0.1],
        thumb: [0.1, 0.05, 0.05],
        index: [0.05, 0.05, 0.05],
        middle: [0.05, 0.05, 0.05],
        ring: [0.05, 0.05, 0.05],
        pinky: [0.05, 0.05, 0.05],
        spread: [-0.2, -0.05, 0, 0.05, 0.15],
      },
      right: {
        position: [0.02, 0.25, 0.38], // directly above left palm
        rotation: [-0.1, -0.2, 0.1],
        wristFlex: [0.05, 0],
        thumb: [0.05, 0.05, 0.05], // thumb upright
        index: [1.35, 1.35, 1.1], // tight fist
        middle: [1.35, 1.35, 1.1],
        ring: [1.35, 1.35, 1.1],
        pinky: [1.35, 1.35, 1.1],
        spread: [0.3, 0, 0, 0, 0],
        thumbOpposition: 0.1,
      },
      label: 'Fist with Thumb Up above Flat Palm',
    },
    // 2200ms: HELP LIFT: Right fist rests on left palm, BOTH lift up and move toward chest (ME)
    {
      timeMs: 2200,
      left: {
        position: [-0.02, 0.25, 0.22], // lifted & drawn in towards chest
        rotation: [0.25, 0.1, -0.65],
        wristFlex: [0.25, 0.1],
      },
      right: {
        position: [0.05, 0.38, 0.24], // lifted together with left palm
        rotation: [-0.15, -0.1, 0.1],
        thumb: [0.05, 0.05, 0.05], // upright thumb
        index: [1.35, 1.35, 1.1],
        middle: [1.35, 1.35, 1.1],
        ring: [1.35, 1.35, 1.1],
        pinky: [1.35, 1.35, 1.1],
      },
      label: 'Both Hands Lift toward Self (HELP ME)',
    },
    // 3600ms: Return to rest
    {
      timeMs: 3600,
      left: DEFAULT_REST_POSE_LEFT,
      right: DEFAULT_REST_POSE_RIGHT,
      label: 'Return to Rest',
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. ADDITIONAL COMMON ISL WORDS (YES, NO, FOOD, DOCTOR, STOP)
// ─────────────────────────────────────────────────────────────────────────────

export const SIGN_YES: ISLSignAnimation = {
  id: 'isl_yes',
  name: 'Yes',
  islGloss: 'YES',
  category: 'word',
  durationMs: 2000,
  description: 'Right fist nodding up and down like a head nod.',
  keyframes: [
    { timeMs: 0, left: DEFAULT_REST_POSE_LEFT, right: DEFAULT_REST_POSE_RIGHT },
    {
      timeMs: 500,
      left: { position: [-0.55, -0.3, 0.1] },
      right: {
        position: [0.35, 0.25, 0.35],
        rotation: [-0.3, -0.1, 0.05],
        wristFlex: [-0.3, 0], // tilted up
        thumb: [0.4, 0.6, 0.4],
        index: [1.3, 1.3, 1.1],
        middle: [1.3, 1.3, 1.1],
        ring: [1.3, 1.3, 1.1],
        pinky: [1.3, 1.3, 1.1],
      },
    },
    {
      timeMs: 1000,
      left: { position: [-0.55, -0.3, 0.1] },
      right: {
        position: [0.35, 0.15, 0.35],
        rotation: [-0.3, -0.1, 0.05],
        wristFlex: [0.4, 0], // nodding down
      },
    },
    {
      timeMs: 1400,
      left: { position: [-0.55, -0.3, 0.1] },
      right: {
        position: [0.35, 0.22, 0.35],
        wristFlex: [-0.2, 0], // nod 2
      },
    },
    { timeMs: 2000, left: DEFAULT_REST_POSE_LEFT, right: DEFAULT_REST_POSE_RIGHT },
  ],
};

export const SIGN_NO: ISLSignAnimation = {
  id: 'isl_no',
  name: 'No',
  islGloss: 'NO',
  category: 'word',
  durationMs: 2000,
  description: 'Right index and middle finger snap together against thumb.',
  keyframes: [
    { timeMs: 0, left: DEFAULT_REST_POSE_LEFT, right: DEFAULT_REST_POSE_RIGHT },
    {
      timeMs: 500,
      left: { position: [-0.55, -0.3, 0.1] },
      right: {
        position: [0.35, 0.3, 0.35],
        rotation: [-0.2, -0.15, 0.1],
        thumb: [0.2, 0.1, 0.05],
        index: [0.1, 0.1, 0.05], // open snap
        middle: [0.1, 0.1, 0.05],
        ring: [1.3, 1.3, 1.1],
        pinky: [1.3, 1.3, 1.1],
        spread: [0.3, 0.1, 0, 0, 0],
        thumbOpposition: 0.8,
      },
    },
    {
      timeMs: 1000,
      left: { position: [-0.55, -0.3, 0.1] },
      right: {
        thumb: [0.6, 0.6, 0.4], // snapped shut
        index: [0.75, 0.75, 0.6],
        middle: [0.75, 0.75, 0.6],
      },
    },
    { timeMs: 2000, left: DEFAULT_REST_POSE_LEFT, right: DEFAULT_REST_POSE_RIGHT },
  ],
};

export const SIGN_STOP: ISLSignAnimation = {
  id: 'isl_stop',
  name: 'Stop',
  islGloss: 'STOP',
  category: 'word',
  durationMs: 2200,
  description: 'Right flat hand chops downward into the open palm of the left hand.',
  keyframes: [
    { timeMs: 0, left: DEFAULT_REST_POSE_LEFT, right: DEFAULT_REST_POSE_RIGHT },
    {
      timeMs: 600,
      left: {
        position: [-0.1, 0.05, 0.35],
        rotation: [0.1, 0.1, -0.65], // flat horizontal palm
        wristFlex: [0.2, 0.1],
        thumb: [0.1, 0.05, 0.05],
        index: [0.05, 0.05, 0.05],
        middle: [0.05, 0.05, 0.05],
        ring: [0.05, 0.05, 0.05],
        pinky: [0.05, 0.05, 0.05],
      },
      right: {
        position: [0.2, 0.45, 0.35], // raised above
        rotation: [-0.4, 0.2, 0.8],
        wristFlex: [0.1, 0],
        thumb: [0.2, 0.1, 0.05],
        index: [0.05, 0.05, 0.05],
        middle: [0.05, 0.05, 0.05],
        ring: [0.05, 0.05, 0.05],
        pinky: [0.05, 0.05, 0.05],
      },
    },
    {
      timeMs: 1200,
      left: {
        position: [-0.1, 0.05, 0.35],
      },
      right: {
        position: [-0.05, 0.12, 0.35], // sharp chop into left palm
        rotation: [-0.2, 0.15, 0.8],
      },
      label: 'Chop onto Palm',
    },
    { timeMs: 2200, left: DEFAULT_REST_POSE_LEFT, right: DEFAULT_REST_POSE_RIGHT },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. TWO-HANDED ISL FINGERSPELLING (A – Z)
// In ISL, fingerspelling is performed using BOTH hands.
// Left hand acts as the visual reference/vowel frame, and Right hand indicates.
// ─────────────────────────────────────────────────────────────────────────────

export function createISLFingerspellingLetter(char: string): ISLSignAnimation {
  const upper = char.toUpperCase();

  // Custom keyframe for representative letters
  // For Vowels A, E, I, O, U: Right index finger touches left hand finger tips!
  // A: Left thumb
  // E: Left index
  // I: Left middle
  // O: Left ring
  // U: Left pinky
  let leftPose: Partial<HandPoseState> = {
    position: [-0.18, 0.15, 0.38],
    rotation: [0.1, 0.15, -0.75], // Left flat palm facing inward/upward
    wristFlex: [0.2, 0.1],
    thumb: [0.1, 0.05, 0.05],
    index: [0.05, 0.05, 0.05],
    middle: [0.05, 0.05, 0.05],
    ring: [0.05, 0.05, 0.05],
    pinky: [0.05, 0.05, 0.05],
    spread: [-0.3, -0.08, 0, 0.08, 0.2],
  };

  let rightPose: Partial<HandPoseState> = {
    position: [0.02, 0.22, 0.42], // Right pointing index touching left target
    rotation: [-0.35, -0.2, 0.25],
    wristFlex: [0.1, 0],
    thumb: [0.8, 0.6, 0.4],
    index: [0.05, 0.05, 0.05], // index finger extended
    middle: [1.3, 1.3, 1.1],
    ring: [1.3, 1.3, 1.1],
    pinky: [1.3, 1.3, 1.1],
  };

  switch (upper) {
    case 'A':
      // Right index touches tip of left thumb
      rightPose.position = [-0.12, 0.08, 0.4];
      break;
    case 'E':
      // Right index touches tip of left index
      rightPose.position = [-0.15, 0.32, 0.4];
      break;
    case 'I':
      // Right index touches tip of left middle
      rightPose.position = [-0.18, 0.36, 0.4];
      break;
    case 'O':
      // Right index touches tip of left ring
      rightPose.position = [-0.21, 0.32, 0.4];
      break;
    case 'U':
      // Right index touches tip of left pinky
      rightPose.position = [-0.24, 0.24, 0.4];
      break;
    case 'C':
      // Right hand forms curved 'C' on left palm
      rightPose.position = [-0.14, 0.2, 0.42];
      rightPose.thumb = [0.4, 0.2, 0.1];
      rightPose.index = [0.4, 0.4, 0.3];
      rightPose.middle = [0.4, 0.4, 0.3];
      rightPose.ring = [0.4, 0.4, 0.3];
      rightPose.pinky = [0.4, 0.4, 0.3];
      break;
    case 'L':
      // Left hand forms 'L' with thumb and index upright
      leftPose = {
        position: [-0.2, 0.25, 0.35],
        rotation: [-0.15, 0.2, -0.1],
        thumb: [0.05, 0.05, 0.05], // L shape
        index: [0.05, 0.05, 0.05],
        middle: [1.3, 1.3, 1.1],
        ring: [1.3, 1.3, 1.1],
        pinky: [1.3, 1.3, 1.1],
        spread: [-0.5, 0, 0, 0, 0],
      };
      rightPose.position = [0.35, -0.1, 0.2];
      break;
    case 'V':
      // Right hand forms 'V' (index and middle spread) resting on left palm
      leftPose.position = [-0.15, 0.1, 0.35];
      rightPose.position = [-0.12, 0.25, 0.38];
      rightPose.index = [0.05, 0.05, 0.05];
      rightPose.middle = [0.05, 0.05, 0.05];
      rightPose.ring = [1.3, 1.3, 1.1];
      rightPose.pinky = [1.3, 1.3, 1.1];
      rightPose.spread = [0.2, 0.2, -0.2, 0, 0];
      break;
    default:
      // General consonant touch on left palm
      rightPose.position = [-0.16, 0.22, 0.4];
      break;
  }

  return {
    id: `isl_finger_${upper}`,
    name: upper,
    islGloss: upper,
    category: 'fingerspelling',
    durationMs: 1400,
    description: `Two-handed ISL fingerspelling letter "${upper}".`,
    keyframes: [
      { timeMs: 0, left: DEFAULT_REST_POSE_LEFT, right: DEFAULT_REST_POSE_RIGHT },
      { timeMs: 400, left: leftPose, right: rightPose, label: `Sign "${upper}"` },
      { timeMs: 1000, left: leftPose, right: rightPose },
      { timeMs: 1400, left: DEFAULT_REST_POSE_LEFT, right: DEFAULT_REST_POSE_RIGHT },
    ],
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. ANIMATION REGISTRY MAP
// ─────────────────────────────────────────────────────────────────────────────

export const ISL_ANIMATION_CATALOG: Record<string, ISLSignAnimation> = {
  hello: SIGN_HELLO,
  'thank you': SIGN_THANK_YOU,
  thanks: SIGN_THANK_YOU,
  'how are you': SIGN_HOW_ARE_YOU,
  'i need water': SIGN_I_NEED_WATER,
  water: SIGN_I_NEED_WATER,
  'please help me': SIGN_PLEASE_HELP_ME,
  help: SIGN_PLEASE_HELP_ME,
  yes: SIGN_YES,
  no: SIGN_NO,
  stop: SIGN_STOP,
};
