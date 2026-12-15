import { BackupSection } from "@/components/BackupSection";
import StoreUpdateCheck from "@/components/StoreUpdateCheck";
import CustomPicker from "@/components/CustomPicker";
import { DARK, LIGHT } from "@/constants/colors";
import { globalStyles } from "@/constants/styles";
import { useAdsStore } from "@/store/adsStore";
import { useDeviceSettingsStore } from "@/store/deviceSettingsStore";
import { useLanguageStore } from "@/store/languageStore";
import { useThemeStore } from "@/store/themeStore";
import { Language, LANGUAGES } from "@/types/language.types";
import { openAlarmPermissionSettings, openBatteryOptimizationSettings, openNotificationSettings, requestNotificationPermission } from "@/utils/system";
import { MaterialDesignIcons } from "@react-native-vector-icons/material-design-icons/static";
import { Alert, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

export default function SettingsScreen() {
    // Stores
    const theme = useThemeStore((state) => state.theme);
    const mode = useThemeStore((state) => state.themeMode);
    const language = useLanguageStore((state) => state.language);
    const tr = useLanguageStore((state) => state.tr);
    const notificationsEnabled = useDeviceSettingsStore((state) => state.notificationPermission);
    const batteryOptimization = useDeviceSettingsStore((state) => state.batteryOptimization);
    const privacyOptionsRequired = useAdsStore((state) => state.privacyOptionsRequired);

    // Safe area insets
    const insets = useSafeAreaInsets();
    const topInset = 8;
    const bottomInset = insets.bottom + 8;

    // Switch colour when off (theme toggle in light mode, notifications off)
    const switchOffColor = mode === "light" ? LIGHT.border : DARK.disabled;

    // ------------------------------------------------------------
    // Handle Theme Toggle
    // ------------------------------------------------------------
    const handleTheme = () => {
        useThemeStore.getState().toggleTheme();
    }

    // ------------------------------------------------------------
    // Handle Language Change
    // ------------------------------------------------------------
    const handleLanguage = (lang: Language) => {
        useLanguageStore.getState().setLanguage(lang);
    };

    // ------------------------------------------------------------
    // Toggle notifications (request when off, open settings when on)
    // ------------------------------------------------------------
    const handleNotificationsToggle = async () => {
        if (notificationsEnabled) {
            await openNotificationSettings();
        } else {
            await requestNotificationPermission(tr);
        }
    };

    // ------------------------------------------------------------
    // Ad privacy — reopens Google's consent form
    // ------------------------------------------------------------
    const handleAdPrivacy = async () => {
        try {
            await useAdsStore.getState().openPrivacyOptions();
        } catch (err) {
            console.error("Ad privacy options error:", err);
            Alert.alert(tr.errors.somethingWrong, tr.ads.privacyError);
        }
    };

    return (
        <SafeAreaView
            style={[globalStyles.container, { backgroundColor: theme.bgAlt }]}
            edges={['left', 'right']}
        >
            <ScrollView
                style={[globalStyles.container, { backgroundColor: theme.bgAlt }]}
                contentContainerStyle={[globalStyles.scrollContent, { paddingTop: topInset, paddingBottom: bottomInset }]}
                showsVerticalScrollIndicator={false}
            >

                {/* Display Options */}
                <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <Text style={[styles.sectionTitle, { color: theme.primaryAlt }]}>
                        {tr.settings.displayOptions}
                    </Text>
                    <TouchableOpacity style={globalStyles.row} onPress={handleTheme} activeOpacity={0.7}>
                        <View style={[globalStyles.rowIcon, { backgroundColor: theme.primary + '15' }]}>
                            <MaterialDesignIcons
                                name={mode === "light" ? "white-balance-sunny" : "weather-night"}
                                size={22}
                                color={theme.primary}
                            />
                        </View>
                        <View style={globalStyles.rowText}>
                            <Text style={[globalStyles.rowTitle, { color: theme.muted }]}>Theme</Text>
                            <Text style={[styles.rowSubtitle, { color: theme.primary }]}>
                                {mode === "light" ? "Light" : "Dark"}
                            </Text>
                        </View>
                        <MaterialDesignIcons
                            name={mode === "light" ? "toggle-switch-off-outline" : "toggle-switch"}
                            size={40}
                            color={switchOffColor}
                        />
                    </TouchableOpacity>
                </View>

                {/* Language */}
                <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <Text style={[styles.sectionTitle, { color: theme.primaryAlt }]}>
                        {tr.labels.language}
                    </Text>
                    <CustomPicker
                        items={LANGUAGES}
                        selectedValue={language}
                        onValueChange={(value) => handleLanguage(value as Language)}
                        textColor={theme.muted}
                        selectedColor={theme.action1}
                        backgroundColor={theme.bgAlt}
                        modalBackgroundColor={theme.surface}
                        borderColor={theme.divider}
                    />
                </View>

                {/* Notifications */}
                <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, styles.sectionTitleInline, { color: theme.primaryAlt }]}>
                            {tr.settings.notifications}
                        </Text>
                        <MaterialDesignIcons
                            name={notificationsEnabled ? "toggle-switch" : "toggle-switch-off-outline"}
                            size={40}
                            color={notificationsEnabled ? theme.primary : switchOffColor}
                            onPress={handleNotificationsToggle}
                            style={{ marginVertical: -11 }}
                        />
                    </View>

                    {Platform.OS === "android" && (
                        <View style={styles.subSections} pointerEvents={notificationsEnabled ? "auto" : "none"}>
                            {!notificationsEnabled && (
                                <View style={[StyleSheet.absoluteFill, styles.subSectionsOverlay, { backgroundColor: theme.surface }]} />
                            )}

                            {/* Battery optimization */}
                            <TouchableOpacity style={globalStyles.row} onPress={openBatteryOptimizationSettings} activeOpacity={0.7}>
                                <View style={[globalStyles.rowIcon, { backgroundColor: (batteryOptimization ? theme.warning : theme.primary) + '15' }]}>
                                    <MaterialDesignIcons
                                        name={batteryOptimization ? "battery-alert-variant-outline" : "battery-check-outline"}
                                        size={22}
                                        color={batteryOptimization ? theme.warning : theme.success}
                                    />
                                </View>
                                <View style={globalStyles.rowText}>
                                    <Text style={[globalStyles.rowTitle, { color: theme.muted }]}>
                                        {tr.settings.batteryOptTitle}
                                    </Text>
                                    <Text style={[styles.rowSubtitle, { color: theme.muted }]}>
                                        {tr.settings.batteryOptBody}
                                    </Text>
                                </View>
                                {batteryOptimization ? (
                                    <MaterialDesignIcons name="alert-circle-outline" size={22} color={theme.warning} />
                                ) : (
                                    <MaterialDesignIcons name="check-circle" size={24} color={theme.success} />
                                )}
                            </TouchableOpacity>

                            <View style={[globalStyles.hairlineDivider, { backgroundColor: theme.border }]} />

                            {/* Alarms & reminders */}
                            <TouchableOpacity style={globalStyles.row} onPress={openAlarmPermissionSettings} activeOpacity={0.7}>
                                <View style={[globalStyles.rowIcon, { backgroundColor: theme.primary + '15' }]}>
                                    <MaterialDesignIcons name="alarm" size={22} color={theme.primary} />
                                </View>
                                <View style={globalStyles.rowText}>
                                    <Text style={[globalStyles.rowTitle, { color: theme.muted }]}>
                                        {tr.settings.alarmAccessTitle}
                                    </Text>
                                    <Text style={[styles.rowSubtitle, { color: theme.muted }]}>
                                        {tr.settings.alarmAccessBody}
                                    </Text>
                                </View>
                                <MaterialDesignIcons name="open-in-new" size={18} color={theme.primary} style={{ opacity: 0.5 }} />
                            </TouchableOpacity>
                        </View>
                    )}
                </View>

                {/* Backup */}
                <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <Text style={[styles.sectionTitle, { color: theme.primaryAlt }]}>
                        Backup
                    </Text>
                    <BackupSection />
                </View>

                {/* Ad Privacy (only where Google requires it, e.g. EEA/UK) */}
                {privacyOptionsRequired && (
                    <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                        <Text style={[styles.sectionTitle, { color: theme.primaryAlt }]}>
                            {tr.ads.privacyRow}
                        </Text>
                        <TouchableOpacity
                            style={[styles.wideButton, { backgroundColor: theme.info + '20' }]}
                            onPress={handleAdPrivacy}
                            activeOpacity={0.6}
                        >
                            <MaterialDesignIcons name="shield-account-outline" size={16} color={theme.info} />
                            <Text style={[styles.wideButtonText, { color: theme.info }]}>
                                {tr.ads.privacyButton}
                            </Text>
                        </TouchableOpacity>
                        <Text style={[styles.infoText, { color: theme.placeholder }]}>
                            {tr.ads.privacyInfo}
                        </Text>
                    </View>
                )}

                {/* App Updates */}
                <View style={[styles.sectionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <Text style={[styles.sectionTitle, { color: theme.primaryAlt }]}>
                        {tr.updates.rowLabel}
                    </Text>
                    <StoreUpdateCheck />
                </View>

            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    sectionCard: {
        borderWidth: 1,
        borderRadius: 16,
        padding: 16,
        overflow: "hidden",
    },
    sectionTitle: {
        fontSize: 13,
        fontWeight: "600",
        letterSpacing: 0.5,
        textTransform: "uppercase",
        opacity: 0.8,
        marginBottom: 12,
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 12,
    },
    sectionTitleInline: {
        marginBottom: 0,
    },
    subSections: {
        position: "relative",
    },
    subSectionsOverlay: {
        opacity: 0.7,
        zIndex: 10,
        borderRadius: 12,
    },
    rowSubtitle: {
        fontSize: 13,
        lineHeight: 18,
        opacity: 0.7,
        includeFontPadding: false,
    },
    // Same shape as the "Check for updates" button
    wideButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        padding: 10,
        borderRadius: 8,
        gap: 6,
    },
    wideButtonText: {
        fontSize: 16,
        fontWeight: "600",
        includeFontPadding: false,
    },
    // Same as the hint under "Check for updates"
    infoText: {
        fontSize: 13,
        textAlign: "center",
        marginTop: 8,
        marginBottom: 1,
    },
});
