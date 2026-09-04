import { normalize } from './document'
import type { CompositionDocument } from './types'

export function fixtureDocument(): CompositionDocument {
  return normalize({
    schema: 1,
    fps: 30,
    size: { width: 1080, height: 1920 },
    duration: 30.0,
    tracks: {
      picture: [
        { id: 'c3', sourceClipId: 'c3', length: 10.4 },
        { id: 'c1', sourceClipId: 'c1', length: 9.4 },
        { id: 'c2', sourceClipId: 'c2', length: 10.2 },
      ],
      caption: [
        { id: 'v1', start: 0.0, duration: 2.4, text: 'the bottleneck is editing', x: 50, y: 84 },
        { id: 'v3', start: 4.3, duration: 2.6, text: "I can't live my life like that", x: 50, y: 84 },
        { id: 'v5', start: 8.5, duration: 2.2, text: 'four hours a reel', x: 50, y: 50 },
        { id: 'v6', start: 10.7, duration: 2.4, text: 'the bottleneck was never the idea', x: 50, y: 84 },
        { id: 'v8', start: 14.9, duration: 2.1, text: 'so we built the editor first', x: 50, y: 84 },
        { id: 'v10', start: 18.7, duration: 2.3, text: 'you keep the taste', x: 50, y: 26 },
        { id: 'v11', start: 21.0, duration: 2.0, text: 'it keeps the busywork', x: 50, y: 26 },
        { id: 'v13', start: 24.6, duration: 2.6, text: 'five clips, one reel', x: 50, y: 84 },
        { id: 'v14', start: 27.2, duration: 2.8, text: 'link in bio', x: 50, y: 50 },
      ],
      speech: [],
      overlay: [
        { id: 'v2', start: 2.4, duration: 1.9, label: 'Desk still', x: 74, y: 66, width: 118, opacity: 100 },
        { id: 'v4', start: 6.9, duration: 1.6, label: 'Timeline screenshot', x: 50, y: 40, width: 170, opacity: 100 },
        { id: 'v7', start: 13.1, duration: 1.8, label: 'Run finishing', x: 70, y: 30, width: 126, opacity: 100 },
        { id: 'v9', start: 17.0, duration: 1.7, label: 'Cut list', x: 32, y: 62, width: 120, opacity: 100 },
        { id: 'v12', start: 23.0, duration: 1.6, label: 'Publish tap', x: 50, y: 70, width: 136, opacity: 100 },
      ],
      audio: [
        {
          id: 'bed',
          start: 0.0,
          offset: 0.0,
          label: 'Happy Birthday · Busy Signal',
          volume: 0.4,
        },
      ],
    },
    locked: [],
  })
}
