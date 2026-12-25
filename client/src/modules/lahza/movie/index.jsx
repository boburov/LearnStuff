import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Movie} from './Movie.jsx';
import {projectEnd} from './model.js';

const empty = {name: '', width: 1080, height: 1920, fps: 30, tracks: [], clips: []};
registerRoot(() => (
  <Composition id="Movie" component={Movie} defaultProps={{project: empty, base: ''}} width={1080} height={1920} fps={30} durationInFrames={1}
    calculateMetadata={({props: {project: p}}) => ({width: p.width, height: p.height, fps: p.fps, durationInFrames: projectEnd(p)})} />
));
