import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Card } from '@/components/ui/primitives';
import { Text } from '@/components/ui/text';
import type { CategorySuggestion } from '@/lib/ai/parse';

export function CategorySuggestionCard({
  suggestion,
  source,
  loading,
  error,
  onApprove,
  onDismiss,
  onRetry,
}: {
  suggestion: CategorySuggestion | null;
  source?: 'model' | 'heuristic';
  loading?: boolean;
  error?: string | null;
  onApprove: () => void;
  onDismiss: () => void;
  onRetry: () => void;
}) {
  if (!loading && !suggestion && !error) return null;
  return (
    <Card className="gap-md p-lg">
      <View className="flex-row items-center gap-sm">
        <Icon name="category" size={20} color="on-primary-soft" />
        <Text variant="title-md">SpendWise AI suggestion</Text>
      </View>
      {loading ? (
        <Text variant="body-sm" className="text-ink-2">
          Asking the local model which of your categories fits…
        </Text>
      ) : error ? (
        <View className="gap-sm">
          <Text variant="body-sm" className="text-ink-2">
            {error}
          </Text>
          <Button label="Try again" variant="secondary" size="sm" onPress={onRetry} />
        </View>
      ) : suggestion ? (
        <View className="gap-sm">
          <Text variant="body-md">
            {suggestion.merchant} → {suggestion.category}
          </Text>
          <Text variant="body-sm" className="text-ink-2">
            {Math.round(suggestion.confidence * 100)}% · {suggestion.reason}
            {source === 'heuristic' ? ' · offline match, still needs your approval' : ''}
          </Text>
          <View className="flex-row gap-sm">
            <Button label="Use category" size="sm" className="flex-1" onPress={onApprove} />
            <Button label="Dismiss" size="sm" variant="secondary" className="flex-1" onPress={onDismiss} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}
