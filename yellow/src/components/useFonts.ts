import {useEffect, useState} from 'react';
import {continueRender, delayRender} from 'remotion';

const FACES = [
  '400 40px "IBM Plex Sans Arabic"',
  '600 40px "IBM Plex Sans Arabic"',
  '700 40px "IBM Plex Sans Arabic"',
  '600 40px "Cairo"',
  '700 40px "Cairo"',
  '800 40px "Cairo"',
  '400 40px "Amiri Quran"',
];

export const useFonts = () => {
  const [handle] = useState(() => delayRender('loading arabic fonts'));
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        continueRender(handle);
      }
    };
    Promise.all(FACES.map((f) => document.fonts.load(f)))
      .then(() => document.fonts.ready)
      .then(finish)
      .catch(finish);
    return finish;
  }, [handle]);
};
