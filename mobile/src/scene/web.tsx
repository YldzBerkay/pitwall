/** One of our own pages (car, garage, characters) inside the app: a web view on phones, a frame in the browser. */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Asset } from 'expo-asset';

export interface PageHandle { send: (m: object) => void }
export interface PageProps { /** settings the page reads before it starts, on phones */ before?: string; page: number; onMessage: (m: Record<string, unknown>) => void; onLoad?: () => void; style?: StyleProp<ViewStyle>; touch?: boolean; label?: string }

export const Page = forwardRef<PageHandle, PageProps>(function Page({ page, before, onMessage, onLoad, style, touch = true, label }, ref) {
  const [uri, setUri] = useState<string | null>(null);
  const [life, setLife] = useState(0);
  const web = useRef<{ postMessage: (s: string) => void } | null>(null);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const hear = useRef(onMessage);
  useEffect(() => { hear.current = onMessage; });
  useEffect(() => {
    let on = true;
    const a = Asset.fromModule(page);
    if (Platform.OS === 'web') setUri(a.uri);
    else a.downloadAsync().then((x) => on && setUri(x.localUri ?? x.uri), () => undefined);
    return () => { on = false; };
  }, [page]);
  useImperativeHandle(ref, () => ({
    send: (m) => {
      const s = JSON.stringify(m);
      if (Platform.OS === 'web') frame.current?.contentWindow?.postMessage(s, '*');
      else web.current?.postMessage(s);
    },
  }), []);
  const got = useCallback((data: unknown) => {
    let m = data;
    if (typeof m === 'string') {
      try { m = JSON.parse(m); } catch { return; }
    }
    if (m && typeof m === 'object' && 'type' in m) hear.current(m as Record<string, unknown>);
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const f = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow) got(e.data); };
    window.addEventListener('message', f);
    return () => window.removeEventListener('message', f);
  }, [got]);
  if (!uri) return <View style={style} />;
  if (Platform.OS === 'web') return <View style={[style, !touch && { pointerEvents: 'none' }]}><iframe ref={frame} src={uri} onLoad={onLoad} title={label ?? 'sahne'} style={{ border: 0, width: '100%', height: '100%', background: 'transparent' }} /></View>;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the module exists only on phones
  const { WebView } = require('react-native-webview') as typeof import('react-native-webview');
  return (
    <View style={[style, { overflow: 'hidden' }, !touch && { pointerEvents: 'none' }]} accessible accessibilityLabel={label}>
      <WebView
        key={life} ref={web as never} source={{ uri }} originWhitelist={['*']} allowFileAccess allowFileAccessFromFileURLs allowUniversalAccessFromFileURLs allowingReadAccessToURL={uri.slice(0, uri.lastIndexOf('/'))}
        style={{ flex: 1, backgroundColor: 'transparent' }} scrollEnabled={false} bounces={false} overScrollMode="never" setSupportMultipleWindows={false} androidLayerType="hardware"
        injectedJavaScriptBeforeContentLoaded={before} onLoadEnd={onLoad} onMessage={(e) => got(e.nativeEvent.data)}
        // The system may take the page away when memory is short; it simply starts again.
        onContentProcessDidTerminate={() => setLife((n) => n + 1)} onRenderProcessGone={() => setLife((n) => n + 1)}
      />
    </View>
  );
});
