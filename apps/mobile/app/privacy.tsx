import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { colors } from "@tikuret/design-tokens";
import { PageStickyHeader } from "../components/PageStickyHeader";
import { STICKY_HEADER_SPACER_HEIGHT } from "../components/stickyHeaderMetrics";
import { SabaeanDivider } from "../components/SabaeanDivider";
import { useScrollHeader } from "../hooks/useScrollHeader";
import { usePageContentPadding } from "../hooks/usePageContentPadding";

export default function PrivacyScreen() {
  const { t } = useTranslation();
  const { scrollY, onScroll } = useScrollHeader();
  const pagePadding = usePageContentPadding();
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: pagePadding }]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <View style={styles.headerSpacer} />
        <SabaeanDivider />

        <Section title="What Tikuret is">
          <Text style={styles.copy}>
            Tikuret is an educational learning companion. Lessons, focus tools, habits, knowledge checks, and the optional
            attention self-reflection help you notice patterns and build practical skills. Tikuret does not diagnose ADHD or
            any other condition, and it does not replace care from a qualified professional.
          </Text>
        </Section>

        <Section title="What we collect">
          <Bullet text="Account details you provide, such as your email, display name, language, and optional date of birth." />
          <Bullet text="Learning activity, such as completed lessons, quiz attempts, focus sessions, habits, and reflections." />
          <Bullet text="Optional self-reflection answers, only if you choose to take the reflection after giving consent." />
          <Bullet text="Technical information needed to keep your account secure, such as session records and audit events." />
        </Section>

        <Section title="Sensitive self-reflection">
          <Text style={styles.copy}>
            The attention self-reflection asks about attention, activity, emotional regulation, and daily impact. Because these
            questions are sensitive, we ask for your explicit consent before you begin. You can skip optional context questions
            and stop at any time. Learners under 18 need a parent or guardian to verify consent first.
          </Text>
          <Text style={styles.copy}>
            Reflection results are descriptive. They report self-reported experiences and daily impact. They do not assign a
            diagnosis, subtype, or severity level, and they are never shown as a clinical result.
          </Text>
        </Section>

        <Section title="How your data is used">
          <Bullet text="To save your progress and personalise lesson and module suggestions." />
          <Bullet text="To send reminders you choose to enable, respecting quiet hours you set." />
          <Bullet text="To keep the service secure, prevent abuse, and understand which content is useful." />
          <Text style={styles.copy}>
            We do not sell your personal data and we do not use sensitive self-reflection answers for advertising.
          </Text>
        </Section>

        <Section title="Your choices">
          <Bullet text="You can withdraw consent for the self-reflection from your account settings." />
          <Bullet text="You can pause or delete habits, reflections, and reminders at any time." />
          <Bullet text="You can request deletion of your account, which deactivates it and revokes active sessions." />
          <Bullet text="You can export or ask questions about your data by contacting the Tikuret team." />
        </Section>

        <Section title="Children and guardians">
          <Text style={styles.copy}>
            If a learner is under 18, a parent or guardian must confirm consent for the optional self-reflection by email code.
            Guardians can decline, and no reflection data will be collected.
          </Text>
        </Section>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Questions?</Text>
          <Text style={styles.copy}>
            Contact the Tikuret team if you have a privacy question or want help managing your data.
          </Text>
        </View>

        <Pressable style={styles.primary} onPress={() => router.back()}>
          <Text style={styles.primaryText}>{t("back")}</Text>
        </Pressable>
      </ScrollView>
      <PageStickyHeader
        scrollY={scrollY}
        title={t("privacy")}
        onBack={() => router.back()}
        backLabel={t("back")}
      />
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.supportingNeutral },
  content: { paddingBottom: 44 },
  headerSpacer: { height: STICKY_HEADER_SPACER_HEIGHT },
  section: { backgroundColor: colors.parchmentCard, borderRadius: 20, borderWidth: 1, borderColor: colors.parchmentBorder, padding: 17, marginBottom: 13 },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: "800", marginBottom: 6 },
  copy: { color: colors.inkMuted, lineHeight: 22, marginTop: 6 },
  bulletRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  bulletDot: { color: colors.terracotta, fontWeight: "900" },
  bulletText: { flex: 1, color: colors.inkMuted, lineHeight: 21 },
  notice: { backgroundColor: colors.forestMuted, borderRadius: 18, borderWidth: 1, borderColor: `${colors.forest}25`, padding: 16, marginBottom: 14 },
  noticeTitle: { color: colors.forest, fontWeight: "800" },
  primary: { backgroundColor: colors.forest, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  primaryText: { color: "white", fontWeight: "800" },
});
