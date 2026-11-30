import React, { useEffect, useState } from 'react';
import { Pressable, TextInput, TextInputProps, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useWritingPrompts } from '@/hooks/useWritingPrompts';
import { promptPlaceholder, WritingContext } from '@/lib/writingPrompts';
import { T } from '@/components/ui';

type Props = Omit<TextInputProps, 'value' | 'placeholder'> & {
  value: string; context: WritingContext; enabled?: boolean; emptyLabel: string;
};
export function AIWritingField({ value, context, enabled = true, emptyLabel, onFocus, onBlur, testID, ...props }: Props) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  const [index, setIndex] = useState(0);
  const ai = useWritingPrompts(context, enabled && !value.length);
  useEffect(() => { if (!enabled) setFocused(false); }, [enabled]);
  useEffect(() => { if (ai.prompts.length) setIndex(Math.floor(Date.now() / 1000) % ai.prompts.length); }, [ai.prompts]);
  useEffect(() => {
    if (!enabled || focused || value.length || !ai.active || ai.prompts.length < 2) return;
    const timer = setInterval(() => setIndex(i => (i + 1) % ai.prompts.length), 8000);
    return () => clearInterval(timer);
  }, [enabled, focused, value.length, ai.active, ai.prompts.length]);
  return (
    <View>
      <TextInput {...props} testID={testID} value={value} multiline placeholderTextColor={c.mutedForeground}
        placeholder={promptPlaceholder(value, focused, ai.prompts, index, emptyLabel)}
        onFocus={e => { setFocused(true); onFocus?.(e); }} onBlur={e => { setFocused(false); onBlur?.(e); }} />
      {enabled && !value.length && !focused ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <T v="small" muted style={{ flex: 1, fontSize: 11 }}>
            {ai.status === 'loading' ? 'Generating AI prompts…' : ai.status === 'error' ? 'AI prompts unavailable. You can still write.' :
              context.kind === 'habit' ? 'AI uses only the habit name and kind.' : 'AI uses a general journal topic, not your entries.'}
          </T>
          {ai.status === 'ready' || ai.status === 'error' ? (
            <Pressable onPress={ai.status === 'error' ? ai.retry : () => setIndex(i => (i + 1) % ai.prompts.length)}
              accessibilityRole="button" accessibilityLabel={ai.status === 'error' ? 'Retry AI prompts' : 'Next AI prompt'}
              testID={`${testID}-next-prompt`} style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' }}>
              <Feather name="refresh-cw" size={16} color={c.primary} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
