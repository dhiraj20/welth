import { ALL_CURRENCIES, CurrencyPicker } from "@/components/currencyPicker";
import { useSupabase } from "@/hooks/useSupabase";
import {
  OnboardingFormValues,
  onboardingSchema,
} from "@/lib/schemas/onboarding";
import { useUserStore } from "@/store/useStore";
import { useUser } from "@clerk/expo";
import { Feather } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function OnboardingScreen() {
  const { user } = useUser();
  const setCurrency = useUserStore((state) => state.setCurrency);
  const setNeedsOnboarding = useUserStore((state) => state.setNeedsOnboarding);
  const router = useRouter();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(onboardingSchema),
    mode: "onBlur",
    defaultValues: { startingBalance: "" },
  });

  const [selectCurrency, setSelectCurrency] = useState(
    ALL_CURRENCIES.find((c) => c.code === "INR") ?? ALL_CURRENCIES[0],
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<boolean | string>(false);
  const authSupabase = useSupabase();

  const handleSave = async ({ startingBalance }: OnboardingFormValues) => {
    const parsed = parseFloat(startingBalance.replace(/,/g, ""));
    setSaving(true);
    setError("");
    const { error: updateError } = await authSupabase
      .from("users")
      .update({
        currency: selectCurrency.code,
      })
      .eq("clerk_id", user?.id);

    if (updateError) {
      setError("[update Error] - Something wen't wrong. Please try again");
      setSaving(false);
      return;
    }

    const { data: defaultAccount, error: accountFetchError } =
      await authSupabase
        .from("accounts")
        .select("id,balance")
        .eq("user_id", user!.id)
        .eq("is_default", true)
        .single();
    console.log(accountFetchError);

    if (accountFetchError || !defaultAccount) {
      setError("[accountFetchError] Something wen't wrong. Please try again");
      setSaving(false);
      return;
    }

    const { error: txError } = await authSupabase.from("transactions").insert({
      user_id: user!.id,
      account_id: defaultAccount.id,
      type: "INCOME",
      amount: parsed,
      category: "other_income",
      description: "Starting balance",
      date: new Date().toISOString(),
      input_method: "MANUAL",
    });

    if (txError) {
      setSaving(false);
      setError("Something went wrong. Please try again.");
      return;
    }

    const { error: balanceError } = await authSupabase
      .from("accounts")
      .update({ balance: defaultAccount.balance + parsed })
      .eq("id", defaultAccount.id);

    setSaving(false);

    if (balanceError) {
      setError("Something went wrong. Please try again.");
      return;
    }

    setCurrency(selectCurrency.code);
    setNeedsOnboarding(false);
    router.replace("/(root)/(tabs)");
  };

  return (
    <SafeAreaView className="flex-1 bg-brand-body" edges={["top"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 bg-brand-body"
      >
        <View className="flex-grow j px-6 mt-40">
          <Image
            source={require("@/assets/images/welth.png")}
            className="w-36 h-14 mb-10"
            resizeMode="contain"
          />
          <Text className="text-3xl font-bold text-[#1A1D26] mb-2">
            Let&apos;s get started
          </Text>
          <Text className="text-brand-text-muted text-base mb-8">
            A couple of quick details to personalize your experience
          </Text>

          <Text className="text-brand-bg text-xs font-medium mb-1.5">
            A couple of quick details to personalize your experience
          </Text>

          <View>
            <Text className="text-brand-bg text-xs font-medium mb-1.5">
              {selectCurrency?.symbol}
            </Text>
            <Controller
              name="startingBalance"
              control={control}
              render={({ field: { value, onChange } }) => {
                return (
                  <TextInput
                    className="border border-[#E8E6DF] bg-white rounded-xl px-4 py-2 text-[#1A1D26] mb-2"
                    placeholder="eg. 50000"
                    placeholderTextColor="#8A8D96"
                    keyboardType="numeric"
                    returnKeyType="done"
                    value={value}
                    onChangeText={(v) => {
                      setError("");
                      onChange(v);
                    }}
                  />
                );
              }}
            />
            {errors?.startingBalance && (
              <Text className="text-brand-coral mb-2 text-sm">
                {errors.startingBalance?.message}
              </Text>
            )}

            {/* Currency Picker */}
            <Text className="text-brand-bg text-xs font-medium mb-1.5">
              Currency
            </Text>

            <TouchableOpacity
              onPress={() => setPickerOpen(true)}
              className="flex-row items-center justify-between bg-white border border-[#E8E6DF] rounded-xl px-6 py-3.5 mb-6"
            >
              <Text className="text-sm text-brand-bg">
                {selectCurrency.symbol} {selectCurrency.code} -{" "}
                {selectCurrency.name}
              </Text>
              <Feather name="chevron-down" size={16} color="#8A8D96" />
            </TouchableOpacity>

            {error ? (
              <Text className="text-brand-coral text-xs mb-4">{error}</Text>
            ) : null}

            <TouchableOpacity
              className="w-full bg-brand-bg py-4 rounded-xl items-center"
              onPress={handleSubmit(handleSave)}
            >
              <Text className="text-white text-sm font-semibold">
                {saving ? "Saving..." : "Get Started"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
      <CurrencyPicker
        visible={pickerOpen}
        selectedCode={selectCurrency.code}
        onSelect={(currency) => {
          setSelectCurrency(currency);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </SafeAreaView>
  );
}
