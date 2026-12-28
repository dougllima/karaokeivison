import '@fontsource/barlow-semi-condensed/500.css';
import '@fontsource/barlow-semi-condensed/700.css';
import '@fontsource/carter-one/400.css';
import { createRoot } from 'react-dom/client';
import { Link } from './link.ts';
import { Phone } from './phone/Phone.tsx';
import './styles.css';
import './phone.css';
import './tv.css';
import { Tv } from './tv/Tv.tsx';

const isTv = location.pathname.startsWith('/tv');
document.documentElement.classList.add(isTv ? 'is-tv' : 'is-phone');
const link = new Link(isTv ? 'tv' : 'player');
createRoot(document.getElementById('root')!).render(isTv ? <Tv link={link} /> : <Phone link={link} />);
