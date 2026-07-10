// Shared UI kit — every screen builds from these.
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { colors, spacing, radius, type, shadow } from '../../theme';

export function Screen({ children, style }) {
  return <SafeAreaView edges={['bottom']} style={[styles.screen, style]}>{children}</SafeAreaView>;
}

export function LoadingView() {
  return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
}

export function ErrorView({ message, onRetry }) {
  return (
    <View style={styles.center}>
      <Ionicons name="alert-circle-outline" size={40} color={colors.danger} />
      <Text style={styles.errTitle}>Something went wrong</Text>
      <Text style={styles.errMsg}>{message}</Text>
      {onRetry && <PrimaryButton title="Try again" onPress={onRetry} />}
    </View>
  );
}

export function EmptyView({ icon = 'file-tray-outline', title, hint }) {
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={40} color={colors.textMuted} />
      <Text style={styles.errTitle}>{title}</Text>
      {hint ? <Text style={styles.errMsg}>{hint}</Text> : null}
    </View>
  );
}

export function SectionCard({ title, rightAction, children }) {
  return (
    <View style={styles.card}>
      {(title || rightAction) && (
        <View style={styles.cardHeader}>
          <Text style={type.heading}>{title}</Text>
          {rightAction}
        </View>
      )}
      {children}
    </View>
  );
}

const CHIP_TONES = {
  default: { bg: '#ECEFF1', fg: '#37474F' },
  info: { bg: colors.infoSoft, fg: colors.info },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
  success: { bg: colors.successSoft, fg: colors.success },
  primary: { bg: colors.primarySoft, fg: colors.primary },
};

export function Chip({ label, tone = 'default' }) {
  const t = CHIP_TONES[tone] ?? CHIP_TONES.default;
  return (
    <View style={[styles.chip, { backgroundColor: t.bg }]}>
      <Text style={[styles.chipText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

export function Avatar({ name, color = colors.primary, size = 48 }) {
  const initials = name.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.36 }}>{initials}</Text>
    </View>
  );
}

export function PrimaryButton({ title, onPress, disabled = false, tone = 'primary' }) {
  const bg = tone === 'danger' ? colors.danger : tone === 'success' ? colors.success : tone === 'warning' ? colors.warning : colors.primary;
  return (
    <Pressable
      onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }]}
    >
      <Text style={styles.btnText}>{title}</Text>
    </Pressable>
  );
}

export function FormField({ label, children }) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

export function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value ?? '—'}</Text>
    </View>
  );
}

// Simple SVG trend chart with reference band for the normal range.
export function TrendChart({ points, min, max, unit, width = 320, height = 140 }) {
  if (!points.length) return <EmptyView icon="pulse-outline" title="No readings yet" />;
  const pad = 14;
  const ys = points.map((p) => p.y);
  const yMin = Math.min(...ys, min ?? Infinity) * 0.97;
  const yMax = Math.max(...ys, max ?? -Infinity) * 1.03;
  const x = (i) => pad + (i / Math.max(points.length - 1, 1)) * (width - pad * 2);
  const y = (v) => height - pad - ((v - yMin) / Math.max(yMax - yMin, 0.001)) * (height - pad * 2);
  const poly = points.map((p, i) => `${x(i)},${y(p.y)}`).join(' ');
  return (
    <View>
      <Svg width={width} height={height}>
        {min != null && max != null && (
          <Rect x={pad} y={y(max)} width={width - pad * 2} height={Math.max(y(min) - y(max), 1)} fill={colors.successSoft} />
        )}
        <Line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke={colors.border} strokeWidth="1" />
        <Polyline points={poly} fill="none" stroke={colors.primary} strokeWidth="2" />
        {points.map((p, i) => (
          <Circle key={i} cx={x(i)} cy={y(p.y)} r="3"
            fill={min != null && (p.y < min || p.y > max) ? colors.danger : colors.primary} />
        ))}
      </Svg>
      <Text style={styles.chartCaption}>
        {points[points.length - 1].y} {unit} latest · {points.length} readings
      </Text>
    </View>
  );
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' ' +
    d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  errTitle: { ...type.heading, marginTop: spacing.md, textAlign: 'center' },
  errMsg: { ...type.caption, textAlign: 'center', marginVertical: spacing.md },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginHorizontal: spacing.lg, marginTop: spacing.md, ...shadow },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  chip: { borderRadius: radius.lg, paddingHorizontal: spacing.sm, paddingVertical: 3, marginRight: spacing.xs, marginBottom: spacing.xs, alignSelf: 'flex-start' },
  chipText: { fontSize: 12, fontWeight: '600' },
  btn: { borderRadius: radius.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, alignItems: 'center', marginTop: spacing.sm },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  fieldLabel: { ...type.caption, fontWeight: '600', marginBottom: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowLabel: { ...type.caption },
  rowValue: { ...type.body, fontWeight: '500', flexShrink: 1, textAlign: 'right' },
  chartCaption: { ...type.caption, marginTop: spacing.xs },
});
