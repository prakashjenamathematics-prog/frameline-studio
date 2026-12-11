import { useEffect } from 'react';
import { Image, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const LOGO_IMAGE = require('../../assets/frameline-logo.png');

export function MobileSplashScreen() {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.92);
  const barWidth = useSharedValue(15);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) });
    scale.value = withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) });
    barWidth.value = withTiming(100, { duration: 1350, easing: Easing.inOut(Easing.ease) });
  }, [opacity, scale, barWidth]);

  const logoAnimStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const progressAnimStyle = useAnimatedStyle(() => ({
    width: `${barWidth.value}%`,
  }));

  return (
    <View className="flex-1 bg-white items-center justify-center px-8">
      <Animated.View style={logoAnimStyle} className="items-center w-full gap-6">
        <Image
          source={LOGO_IMAGE}
          resizeMode="contain"
          style={{ width: 290, height: 102 }}
          accessibilityLabel="FrameLine Studio — Create · Edit · Inspire"
        />

        <View className="w-48 h-1.5 bg-neutral-200 rounded-full overflow-hidden">
          <Animated.View style={progressAnimStyle} className="h-full bg-[#2563EB] rounded-full" />
        </View>

        <Text className="text-xs font-medium text-neutral-500 tracking-wide">
          Video, Photo &amp; Multi-Track Studio
        </Text>
      </Animated.View>
    </View>
  );
}
