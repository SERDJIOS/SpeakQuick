import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MenuCharacterRain } from '../navigation/MenuCharacterRain.jsx';
import { useTouchPulse } from '../../utils/touch-pulse.js';

function SignalCardContent({ icon: Icon, label, value, index }) {
  return (
    <>
      <MenuCharacterRain step={30} columns={16} seed={index} />
      <div className="signal-card-top">
        <span className="signal-card-icon"><Icon size={22} strokeWidth={1.6} aria-hidden="true" /></span>
        <span className="signal-card-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      </div>
      <div className="signal-card-body">
        <span className="signal-card-label">{label}</span>
        <strong className="signal-card-value">{value}</strong>
      </div>
    </>
  );
}

export function LandingSignalCard(props) {
  const [active, setActive] = useState(false);
  const reduceMotion = useReducedMotion();
  const touch = useTouchPulse();
  const lit = active || touch.pulsing;

  return (
    <motion.article
      className="signal-card"
      data-reveal="up"
      style={{ '--reveal-delay': `${Math.min(props.index, 3) * 130}ms` }}
      onHoverStart={() => setActive(true)}
      onHoverEnd={() => setActive(false)}
      onPointerDown={touch.onPointerDown}
      onClick={touch.pulse}
    >
      <div className="signal-card-face">
        <SignalCardContent {...props} />
      </div>
      {/* A clipped duplicate changes text and background along the same moving edge. */}
      <motion.div
        className="signal-card-face signal-card-face--inverted"
        aria-hidden="true"
        initial={false}
        animate={{ clipPath: lit ? 'ellipse(160% 140% at 0% 0%)' : 'ellipse(0% 0% at 0% 0%)' }}
        transition={{ duration: reduceMotion ? 0 : lit ? 0.55 : 0.4, ease: [0.65, 0, 0.35, 1] }}
      >
        <SignalCardContent {...props} />
      </motion.div>
    </motion.article>
  );
}
