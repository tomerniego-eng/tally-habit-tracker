import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Button, Card, T } from '@/components/ui';
import { confettiPieces } from '@/lib/confetti';

export type Celebration = { name: string; label: string; at: number };

/** Mounted only after the milestone acknowledgement has saved successfully. */
export function CelebrationPopup({ celebration, onClose }: { celebration: Celebration; onClose: () => void }) {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(true);
  const pieces = useMemo(() => confettiPieces(width, height), [width, height]);
  const palette = [c.primary, c.success, c.warning, c.destructive, c.accentForeground];

  useEffect(() => {
    let active = true;
    let changed = false;
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      changed = true;
      setReduceMotion(value);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (active && !changed) setReduceMotion(value);
    }).catch(() => { /* Keep the static celebration if the preference is unavailable. */ });
    return () => { active = false; listener.remove(); };
  }, []);

  useEffect(() => {
    progress.setValue(0);
    if (reduceMotion) return;
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 3300, easing: Easing.linear, useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduceMotion]);

  return (
    <Modal transparent visible animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={onClose}
      onShow={() => AccessibilityInfo.announceForAccessibility(`${celebration.name}. ${celebration.label} milestone reached.`)}>
      <View style={styles.screen} accessibilityViewIsModal testID="celebration-popup">
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.background, opacity: .94 }]} />
        {!reduceMotion ? <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
          {pieces.map((piece, i) => (
            <Animated.View key={i} style={[styles.piece, {
              width: piece.round ? 8 : 7, height: piece.round ? 8 : 13,
              borderRadius: piece.round ? 4 : 1, backgroundColor: palette[piece.color],
              opacity: progress.interpolate({ inputRange: [0, .04, .82, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [piece.x, piece.x + piece.drift] }) },
                { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [piece.startY, piece.endY] }) },
                { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: [`${piece.rotation}deg`, `${piece.rotation + piece.spin}deg`] }) },
              ],
            }]} />
          ))}
        </View> : null}
        <Card style={styles.card}>
          <View style={[styles.badge, { backgroundColor: c.accent }]}>
            <Feather name="award" size={40} color={c.accentForeground} />
          </View>
          <T v="label" color={c.primary}>Milestone reached</T>
          <T v="title" accessibilityRole="header" style={styles.center}>{celebration.label}</T>
          <T v="h3" style={styles.center}>{celebration.name}</T>
          <T v="small" muted style={styles.center}>{new Date(celebration.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</T>
          <T v="body" muted style={styles.center}>Recorded in your milestone history.</T>
          <View style={styles.button}>
            <Button label="Continue" onPress={onClose} testID="celebration-dismiss" />
          </View>
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  piece: { position: 'absolute', top: 0, left: 0 },
  card: { width: '100%', maxWidth: 380, alignItems: 'center', gap: 12, padding: 24 },
  badge: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 10 },
});
