/** The page under the stage: upright it begins below the scene and pulls it along, sideways it stands beside it. */
import { useEffect } from 'react';
import { RefreshControl, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useIsFocused } from 'expo-router';
import { C } from '@/theme';
import { ColumnContext, useLayout } from '@/ui/layout';
import { stageScroll, useStageBox } from './stage-layer';
import type { ReactNode } from 'react';

export function StagePage({ tab, children, foot, onPull, pulling }: { tab: 'garaj' | 'arac'; children: ReactNode; /** stays at the lower edge: the one thing this page is for */ foot?: ReactNode; onPull?: () => void; pulling?: boolean }) {
  const box = useStageBox(tab);
  const l = useLayout();
  const here = useIsFocused();
  const own = useSharedValue(0);
  const up = useSharedValue(here);
  const scroll = useAnimatedScrollHandler((e) => {
    own.value = e.contentOffset.y;
    if (up.value) stageScroll.value = e.contentOffset.y;
  });
  // Both pages keep their place while the other one is up; the scene they share goes back to where this one left it.
  useEffect(() => {
    up.value = here;
    if (here) stageScroll.value = own.value;
  }, [here, own, up]);
  // Turned over, the page starts again from its top: the scene above it does.
  useEffect(() => {
    own.value = 0;
    stageScroll.value = 0;
  }, [box.wide, own]);
  const width = box.wide ? l.width - box.left - box.width - l.right : l.width;
  const pull = onPull ? <RefreshControl refreshing={!!pulling} progressViewOffset={box.wide ? 0 : box.height} onRefresh={onPull} /> : undefined;
  return (
    <ColumnContext.Provider value={{ side: 'body', width, gutter: box.wide ? l.right : 0 }}>
      <View style={{ flex: 1, marginLeft: box.wide ? box.width : 0, backgroundColor: C.sheet }}>
        <Animated.ScrollView key={box.wide ? 'side' : 'tall'} onScroll={box.wide ? undefined : scroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingTop: box.wide ? 0 : box.height, paddingBottom: 26, paddingRight: box.wide ? l.right : 0 }} refreshControl={pull}>
          {children}
        </Animated.ScrollView>
        {foot ? <View style={{ paddingRight: l.right, backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line }}>{foot}</View> : null}
      </View>
    </ColumnContext.Provider>
  );
}
