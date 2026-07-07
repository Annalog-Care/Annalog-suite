import { ScrollView, Text, View } from 'react-native';
import { getResidentOverview } from '../../../api/client';
import { useApi } from '../../../hooks/useApi';
import { LoadingView, ErrorView, SectionCard, Chip, Row, Avatar, fmtDate } from '../../../components/ui';
import { spacing, type } from '../../../theme';
import { flagChips } from '../ResidentsScreen';

function age(dob) { return Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 86400000)); }

export default function OverviewSection({ residentId }) {
  const { data, loading, error, reload } = useApi(() => getResidentOverview(residentId), [residentId]);
  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onRetry={reload} />;
  const { resident, contacts, provider, dietary, careTeam, presence } = data;
  const a = resident.mailing_address;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <SectionCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
          <Avatar name={`${resident.given_name} ${resident.family_name}`} color={resident.photo_color} size={64} />
          <View style={{ marginLeft: spacing.md, flex: 1 }}>
            <Text style={type.title}>{resident.given_name} {resident.family_name}</Text>
            <Text style={type.caption}>
              {resident.nickname ? `“${resident.nickname}” · ` : ''}{age(resident.dob)} yrs · {resident.sex} · Room {resident.room ?? '—'}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
              {flagChips(resident.flags).map((c) => <Chip key={c.key} label={c.label} tone={c.tone} />)}
              {presence && <Chip label={presence.status} tone={presence.status === 'present' ? 'success' : 'warning'} />}
            </View>
          </View>
        </View>
        <Row label="Date of birth" value={`${fmtDate(resident.dob)} (${resident.dob})`} />
        <Row label="Phone" value={resident.phone} />
        <Row label="Email" value={resident.email} />
        <Row label="Address" value={a ? `${a.line1}, ${a.city}, ${a.state} ${a.postal_code}` : null} />
        {presence?.note ? <Row label="Presence note" value={presence.note} /> : null}
      </SectionCard>

      <SectionCard title="Contacts">
        {contacts.map((c, i) => (
          <View key={i} style={{ marginBottom: spacing.sm }}>
            <Text style={[type.body, { fontWeight: '600' }]}>{c.party.name} <Text style={type.caption}>({c.party.relationship} · {c.role.replace('_', ' ')})</Text></Text>
            <Text style={type.caption}>{c.party.phone}</Text>
          </View>
        ))}
      </SectionCard>

      <SectionCard title="Care team">
        {provider && <Row label="Preferred provider" value={`${provider.name} (${provider.specialty}) · NPI ${provider.npi}`} />}
        {careTeam.map((m) => <Row key={m.id} label={m.role.replace('_', ' ')} value={m.party?.name} />)}
      </SectionCard>

      <SectionCard title="Dietary order">
        {dietary ? (
          <>
            <Row label="Diet" value={dietary.diet_type} />
            <Row label="Texture" value={dietary.texture} />
            <Row label="Restrictions" value={dietary.restrictions.length ? dietary.restrictions.join('; ') : 'None'} />
            <Row label="Status" value={dietary.status} />
          </>
        ) : <Text style={type.caption}>No dietary order.</Text>}
      </SectionCard>
    </ScrollView>
  );
}
