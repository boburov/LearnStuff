// Klip turi → chizuvchi komponent. registry.js dan alohida: uni server ham (JSX'siz) o'qiydi.
import {Bubble, Dots, Drawing, Finger, Text} from './clips/basic.jsx';
import {Bars} from './scenes/Bars.jsx';
import {EyeBrain, EyeCare, EyeCells, EyeGuards, EyeHero, EyePath, EyePupil, EyeTry} from './scenes/Eye.jsx';

export const COMPONENTS = {text: Text, svg: Drawing, bubble: Bubble, dots: Dots, finger: Finger, bars: Bars,
  eyeHero: EyeHero, eyeGuards: EyeGuards, eyePupil: EyePupil, eyePath: EyePath, eyeBrain: EyeBrain, eyeCells: EyeCells, eyeTry: EyeTry, eyeCare: EyeCare};
