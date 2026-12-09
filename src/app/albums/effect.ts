/**
 * Scroll-effect amplitude of the /albums wheels (ALB-03, D-05). Constants so the client can raise them
 * (zoom 1.5 / shift 25 %) with a one-line change. Keep IMAGE_SHIFT_PCT <= (IMAGE_ZOOM - 1) / 2 * 100,
 * otherwise an empty strip appears on the card edge (1.3 -> 15 %, 1.5 -> 25 %).
 */
export const IMAGE_ZOOM = 1.3;          // resting image scale inside a card
export const IMAGE_SHIFT_PCT = 15;      // max horizontal image travel each way, % of card width
export const IMAGE_ZOOM_BOOST = 0.08;   // extra zoom reached at full drag velocity
export const WHEEL_ZOOM = 1.15;         // hovered / centred wheel enlargement (D-07)

/** Drag / inertia physics (same friction as src/components/DragTrack.tsx). */
export const DRAG_GAIN = 1.5;           // the track follows the pointer 1.5x (D-05)
export const FRICTION = 0.88;
export const MIN_VELOCITY = 0.1;        // px / frame under which inertia stops
export const VELOCITY_FULL = 40;        // px / frame mapped to --v = 1
export const DRAG_THRESHOLD = 4;        // px before a pointer move counts as a drag (blocks the link click)
export const KEY_STEP_CARDS = 1;        // cards moved by an arrow key
