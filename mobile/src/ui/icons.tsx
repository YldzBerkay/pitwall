/** Our own signs for the five places of the game. */
import Svg, { Path, Rect } from 'react-native-svg';

export type Place = 'garaj' | 'arac' | 'yaris' | 'kadro' | 'lig';
export function PlaceIcon({ name, color, hole = '#FFFFFF', size = 24 }: { name: Place; color: string; /** what shows through the visor */ hole?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'garaj' ? <><Path d="M2 10.2L12 4l10 6.2V21h-3.4V11.6H5.4V21H2z" fill={color} /><Path d="M7.4 13.6h9.2v2H7.4zM7.4 17h9.2v2H7.4z" fill={color} /></>
        : name === 'arac' ? <><Path d="M8 2h8v2.6h-2.4l.9 5.4 1.2 1.6v5.2h-1.6V19H16v3H8v-3h1.9v-2.2H8.3v-5.2l1.2-1.6.9-5.4H8z" fill={color} /><Rect x={3.5} y={5.2} width={3.6} height={5} rx={1} fill={color} /><Rect x={16.9} y={5.2} width={3.6} height={5} rx={1} fill={color} /><Rect x={3.5} y={14.4} width={3.6} height={5.2} rx={1} fill={color} /><Rect x={16.9} y={14.4} width={3.6} height={5.2} rx={1} fill={color} /></>
          : name === 'yaris' ? <><Path d="M4 2h2.2v20H4z" fill={color} /><Path d="M6.2 3h4.6v4.2H6.2zM15.4 3H20v4.2h-4.6zM10.8 7.2h4.6v4.2h-4.6zM6.2 11.4h4.6v4.2H6.2zM15.4 11.4H20v4.2h-4.6z" fill={color} /><Path d="M6.2 3H20v12.6H6.2z" fill="none" stroke={color} strokeWidth={1.2} /></>
            : name === 'kadro' ? <><Path d="M12 3c5.4 0 9.5 4 9.5 9.3 0 2.8-.7 5.2-1.7 6.7H9.4c-1 0-1.7-.6-2-1.5l-.5-1.5H3.6c-.7 0-1.2-.6-1.1-1.3C3 7.2 7 3 12 3z" fill={color} /><Path d="M21.3 10.4h-9.5c-1.3 0-2.1.8-2.1 1.9s.8 1.9 2.1 1.9h9.5z" fill={hole} /></>
              : <><Path d="M8.7 5h6.6v16H8.7z" fill={color} /><Path d="M1.5 10.5h6V21h-6zM16.5 13.5h6V21h-6z" fill={color} /></>}
    </Svg>
  );
}
