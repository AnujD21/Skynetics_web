// Every part of the 3D model. `nodes` are the object names in drone.glb (built by
// blender/build_drone.py). Offsets are the exploded positions, in three.js axes:
// +Z is the nose, +Y is up, 1 unit = 100 mm.
// Hardware facts come from the repo README and config.py.

const corners = { fr: [1, 1], fl: [-1, 1], br: [1, -1], bl: [-1, -1] }
const each = (name, r, y) =>
  Object.entries(corners).map(([k, [x, z]]) => ({ name: `${name}_${k}`, to: [x * r, y, z * r] }))

export const PARTS = [
  {
    id: 'thermal', name: 'MLX90640', kind: 'Thermal array', heat: 0.5, anchor: [0, 0, 0.08],
    nodes: [{ name: 'thermal', to: [-0.6, -0.05, 1.2] }],
    view: { dir: [-0.45, -0.12, 1], dist: 3.0 },
    text: 'Looks for warm shapes against cold ground. It works in total darkness and is the main detection sensor.',
    data: [['Resolution', '32 × 24 px'], ['Field of view', '55°'], ['Refresh', '8 Hz on 400 kHz I²C'], ['Full frames', 'about 4 per second']],
    link: 'I²C, Pi pins 3 and 5', live: 'thermal',
  },
  {
    id: 'camera', name: 'Camera Module 3', kind: 'RGB camera', heat: 0.55, anchor: [0, 0, 0.1],
    nodes: [{ name: 'camera', to: [0, 0.05, 1.45] }],
    view: { dir: [0.3, 0.12, 1], dist: 3.0 },
    text: 'Feeds the pilot video and the person detector. The AI looks at one image per second, so the video never waits for it.',
    data: [['Sensor', 'Sony IMX708, 12 MP'], ['Video', '30 fps'], ['Focus', 'Continuous autofocus'], ['Detector', 'YOLO11n at 416 px']],
    link: 'CSI ribbon cable', live: 'camera',
  },
  {
    id: 'ld2450', name: 'HLK-LD2450', kind: 'Motion radar', heat: 0.5, anchor: [0, 0, 0.05],
    nodes: [{ name: 'ld2450', to: [0.62, -0.05, 1.2] }],
    view: { dir: [0.55, -0.1, 1], dist: 3.0 },
    text: 'Tracks people who move, with position and speed. It keeps working in fog, smoke and whiteout, and under thin cover.',
    data: [['Band', '24 GHz FMCW'], ['Targets', 'up to 3 at once'], ['Range', 'about 6 m'], ['Status', 'Software done, mounting next']],
    link: 'UART0, Pi pins 8 and 10', live: 'radar',
  },
  {
    id: 'c4001', name: 'DFRobot C4001', kind: 'Presence radar', heat: 0.45, anchor: [0, -0.02, 0],
    nodes: [{ name: 'c4001', to: [0, -0.95, 0] }],
    view: { dir: [0.7, -0.5, 1], dist: 3.0 },
    text: 'Faces straight down and picks up a person who is lying still, from movements as small as breathing. Used only while hovering.',
    data: [['Band', '24 GHz'], ['Confirms after', '8 s of steady presence'], ['Settle time', '3 s in hover'], ['Status', 'Software done, mounting next']],
    link: 'UART5, Pi pins 32 and 33', live: 'presence',
  },
  {
    id: 'pi4', name: 'Raspberry Pi 4', kind: 'On-board computer', heat: 0.95, anchor: [0, 0.1, 0],
    nodes: [{ name: 'pi4', to: [0, 1.45, 0.5] }],
    view: { dir: [0.75, 0.85, 1], dist: 4.0 },
    text: 'Runs the whole pipeline without a network: sensor drivers, AI, fusion, tracking and the pilot overlay.',
    data: [['Memory', '4 GB'], ['Whole system load', 'about 40% CPU'], ['Detector', '358 ms per image'], ['Network needed', 'None']],
    link: 'Every sensor ends here', live: 'cpu',
  },
  {
    id: 'fc', name: 'BotWing F722', kind: 'Flight controller', heat: 0.75, inner: true, anchor: [0, 0.03, 0],
    nodes: [{ name: 'fc', to: [0, 0.62, 0] }],
    view: { dir: [1, 0.8, 0.85], dist: 3.3 },
    text: 'Flies the drone. The Pi only listens to it and never sends a command, so a software fault cannot steer the aircraft.',
    data: [['Firmware', 'iNav'], ['Telemetry', 'MAVLink, 115200 baud'], ['Direction', 'Read only'], ['Used for', 'Overlay and hover detection']],
    link: 'UART2, Pi pins 27 and 28', live: 'attitude',
  },
  {
    id: 'vtx', name: 'Analog VTX', kind: 'Video transmitter', heat: 0.9, inner: true, anchor: [0, 0.05, 0],
    nodes: [{ name: 'vtx', to: [0, 0.2, -1.25] }],
    view: { dir: [0.9, 0.5, -1], dist: 3.6 },
    text: "Sends the video and overlay to the pilot's goggles as plain analog video, straight from the Pi's composite output.",
    data: [['Input', 'Pi 4 composite video'], ['Goggles layout', '720 × 576 PAL'], ['Latency', 'about 35 ms to the output'], ['Switching', 'Layout changes by itself']],
    link: '3.5 mm A/V jack',
  },
  {
    id: 'receiver', name: 'FlySky receiver', kind: 'Pilot control link', heat: 0.4, inner: true, anchor: [0, 0.05, 0],
    nodes: [{ name: 'receiver', to: [0, 0.75, -1.1] }],
    view: { dir: [-0.9, 0.7, -1], dist: 3.4 },
    text: "Carries the pilot's sticks to the flight controller. A person flies this drone at all times.",
    data: [['Protocol', 'iBUS'], ['Band', '2.4 GHz'], ['Connected to', 'F722, UART2']],
    link: 'Flight controller, not the Pi',
  },
  {
    id: 'battery', name: '6S LiPo', kind: 'Flight pack', heat: 0.6, anchor: [0, 0.22, 0],
    nodes: [{ name: 'battery', to: [0, 1.75, -0.45] }],
    view: { dir: [1, 0.6, -0.55], dist: 4.4 },
    text: 'The overlay shows voltage per cell and works out the cell count itself, so a 3S test pack reads correctly too.',
    data: [['Flight pack', '6S'], ['Bench pack', '3S'], ['Cell count', 'Detected automatically']],
    link: 'Speed controller', live: 'battery',
  },
  {
    id: 'esc', name: 'Speed controller', kind: 'Motor power', heat: 0.85, inner: true, anchor: [0, 0.03, 0],
    nodes: [{ name: 'esc', to: [0, 0.3, 0] }],
    view: { dir: [-1, 0.6, 0.9], dist: 3.3 },
    text: 'Turns battery power into three-phase drive for the four motors, on orders from the flight controller.',
    data: [['Drives', '4 motors'], ['Model shown', 'Illustrative']],
    link: 'Flight controller',
  },
  {
    id: 'motors', name: 'Motors', kind: 'Propulsion', heat: 1, anchor: [0, 0.14, 0],
    nodes: each('motor', 0.62, 0.3),
    view: { dir: [0.7, 0.5, 1], dist: 3.0 },
    text: 'Four brushless motors. Their vibration is why the presence radar sits on foam, away from the props.',
    data: [['Count', '4'], ['Model shown', 'Illustrative']],
    link: 'Speed controller',
  },
  {
    id: 'props', name: 'Propellers', kind: 'Propulsion', heat: 0.12, anchor: [0, 0.05, 0],
    nodes: each('prop', 0.62, 0.95),
    view: { dir: [0.5, 0.75, 1], dist: 4.2 },
    text: 'Two spin clockwise and two counter-clockwise, which cancels out their torque.',
    data: [['Count', '4'], ['Model shown', 'Illustrative']],
    link: 'Motors',
  },
  {
    id: 'frame', name: 'Airframe', kind: 'Structure', heat: 0.18, anchor: [0.3, 0.02, 0.5],
    nodes: [
      { name: 'plate_top', to: [0, 0.88, 0] }, { name: 'plate_bottom', to: [0, -0.35, 0] },
      { name: 'standoffs', to: [0, 0.18, 0] }, { name: 'mount', to: [0, -0.02, 0.5] },
      ...each('arm', 0.42, -0.06), ...each('leg', 0.62, -0.5),
    ],
    view: { dir: [1, 0.7, 1], dist: 8.6 },
    text: 'Two plates, four arms and a tilted sensor mount on the nose. The dimensions in this model are illustrative.',
    data: [['Layout', 'X quadcopter'], ['Sensor mount', 'Angled forward and down'], ['Model shown', 'Illustrative']],
    link: 'Holds everything',
  },
]

export const partById = Object.fromEntries(PARTS.map((p) => [p.id, p]))

export const MODES = [
  { id: 'solid', name: 'Real' },
  { id: 'blueprint', name: 'Blueprint' },
  { id: 'wire', name: 'Wireframe' },
  { id: 'xray', name: 'X-ray' },
  { id: 'thermal', name: 'Thermal' },
]

// Data links drawn between parts while the drone is apart.
export const LINKS = [
  ['thermal', 'pi4'], ['camera', 'pi4'], ['ld2450', 'pi4'], ['c4001', 'pi4'], ['fc', 'pi4'], ['pi4', 'vtx'],
]

// The scroll story: one entry per screen of scrolling.
export const CHAPTERS = [
  { title: 'One drone, three ways to see', text: 'Heat, sight and radar each fail somewhere. Together they cover for one another.', pos: [4.6, 2.1, 6.0], target: [0, 0.2, 0] },
  { title: 'Every part does one job', text: 'Keep scrolling to visit six of them.', pos: [6.6, 3.0, 9.2], target: [0, 0.75, 0.1], labels: true },
  { focus: 'thermal' }, { focus: 'camera' }, { focus: 'ld2450' }, { focus: 'c4001' }, { focus: 'pi4' }, { focus: 'fc' },
  { title: 'Back in one piece', text: 'Next, you take the controls.', pos: [-4.4, 1.5, 6.2], target: [0, 0.2, 0] },
]
