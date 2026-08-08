import {
  CodeFormSchema,
  SignInFormSchema,
  signInSchema,
} from "@/lib/schemas/auth";
import { useSignIn } from "@clerk/expo";
import { zodResolver } from "@hookform/resolvers/zod/dist/zod.js";
import { Link, useRouter } from "expo-router";
import React from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function SignIn() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const router = useRouter();

  const {
    control,
    handleSubmit,
    formState: { errors: formErrors },
  } = useForm<SignInFormSchema>({
    resolver: zodResolver(signInSchema),
    mode: "onBlur",
    defaultValues: { email: "", password: "" },
  });

  const {
    control: codeControl,
    handleSubmit: handleCodeSubmit,
    formState: { errors: codeErrors },
  } = useForm<CodeFormSchema>();

  const onSignInPress = async (values: SignInFormSchema) => {
    const { error } = await signIn.password({
      emailAddress: values.email,
      password: values.password,
    });

    if (error) return;

    if (signIn.status === "complete") {
      await signIn.finalize({
        navigate: ({
          session,
          decorateUrl,
        }: {
          session?: any;
          decorateUrl: (path: string) => string;
        }) => {
          if (session?.currentTask) return;

          const url = decorateUrl("/");
          router.replace(url as any);
        },
      });
    } else if (signIn.status === "needs_second_factor") {
      await signIn.mfa.sendPhoneCode();
    } else if (signIn.status === "needs_client_trust") {
      const emailFactor = signIn.supportedFirstFactors.find(
        (factor: any) => factor.strategy === "email_code",
      );
      if (emailFactor) {
        await signIn.mfa.sendEmailCode();
      }
    } else {
      console.error("Sign in attempt not completed:", signIn);
    }
  };

  const onVerifyPress = async (values: CodeFormSchema) => {
    await signIn.mfa.verifyEmailCode({ code: values.code });
    if (signIn.status === "complete") {
      await signIn.finalize({
        navigate: ({ session, decorateUrl }) => {
          const url = decorateUrl("/");
          router.replace(url as any);
        },
      });
    } else {
      console.error("Sign-in attempt not complete.", signIn);
    }
  };

  const isLoading = fetchStatus === "fetching";

  if (signIn.status === "needs_client_trust") {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 bg-brand-body"
      >
        <View className="flex-1 justify-center px-6 -mt-16">
          <Image
            source={require("@/assets/images/welth.png")}
            className="w-36 h-16 mb-8"
            resizeMode="contain"
          />

          <Controller
            name="code"
            control={codeControl}
            render={({ field: { value, onChange } }) => {
              return (
                <TextInput
                  className="border border-[#E8E6DF] bg-white rounded-xl px-4 py-3 text-[#1A1D26] mb-2"
                  placeholder="Enter verification code"
                  placeholderTextColor="#8A8D96"
                  value={value}
                  onChangeText={onChange}
                />
              );
            }}
          />
          {codeErrors.code && (
            <Text className="text-brand-coral mb-4 text-sm">
              {codeErrors.code?.message}
            </Text>
          )}
          {errors.fields?.code && (
            <Text className="text-brand-coral mb-4 text-sm">
              {errors.fields.code.message}
            </Text>
          )}

          <TouchableOpacity
            className="w-full bg-brand-blue py-4 rounded-xl items-center my-4"
            onPress={handleCodeSubmit(onVerifyPress)}
          >
            {isLoading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text className="text-white text-semibold text-base">Verify</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            className="w-full bg-brand-blue py-4 rounded-xl items-center my-4"
            onPress={() => signIn.mfa.sendEmailCode()}
          >
            <Text className="text-white text-semibold text-base">
              I need a new code
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            className="w-full bg-brand-blue py-4 rounded-xl items-center my-4"
            onPress={() => signIn.reset()}
          >
            <Text className="text-white text-semibold text-base">
              Start Over
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-brand-body"
    >
      <View className="flex-grow j px-6 mt-40">
        <Image
          source={require("@/assets/images/welth.png")}
          className="w-36 h-16 mb-8"
          resizeMode="contain"
        />
        <Text className="text-3xl font-bold text-[#1A1D26] mb-2">
          Welcome back!
        </Text>
        <Text className="text-brand-text-muted text-base mb-8">
          Sign in to your account.
        </Text>

        <View className="flex-1 gap-3 mb-2">
          {/* Email */}
          <Controller
            name="email"
            control={control}
            render={({ field: { value, onChange } }) => {
              return (
                <TextInput
                  className="border border-[#E8E6DF] bg-white rounded-xl px-4 py-3 text-[#1A1D26] mb-2"
                  placeholder="Email"
                  placeholderTextColor="#8A8D96"
                  value={value}
                  onChangeText={onChange}
                  autoCapitalize="words"
                />
              );
            }}
          />
          {formErrors?.email && (
            <Text className="text-brand-coral mb-2 text-sm">
              {formErrors.email?.message}
            </Text>
          )}
          {errors.fields?.identifier && (
            <Text className="text-brand-coral mb-2 text-sm">
              {errors.fields.identifier.message}
            </Text>
          )}

          {/* Password */}
          <Controller
            name="password"
            control={control}
            render={({ field: { value, onChange } }) => {
              return (
                <TextInput
                  className="border border-[#E8E6DF] bg-white rounded-xl px-4 py-3 text-[#1A1D26] mb-2"
                  placeholder="Password"
                  placeholderTextColor="#8A8D96"
                  value={value}
                  onChangeText={onChange}
                  autoCapitalize="words"
                  secureTextEntry
                />
              );
            }}
          />
          {formErrors.password && (
            <Text className="text-brand-coral mb-2 text-sm">
              {formErrors.password?.message}
            </Text>
          )}
          {errors.fields?.password && (
            <Text className="text-brand-coral mb-2 text-sm">
              {errors.fields.password.message}
            </Text>
          )}

          <TouchableOpacity
            className="w-full bg-brand-blue py-4 rounded-xl items-center my-4"
            onPress={handleSubmit(onSignInPress)}
          >
            {isLoading ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text className="text-white text-semibold text-base">
                Sign In
              </Text>
            )}
          </TouchableOpacity>

          {/* Already have a account */}
          <View className="flex-row justify-center">
            <Text className="text-brand-text-muted">
              Don&apos;t have an account?{" "}
            </Text>
            <Link href="/sign-up" className="text-brand-blue font-semibold">
              Sign Up
            </Link>
          </View>

          {/* Required by clerk for captcha protection */}
          <View nativeID="clerk-captcha" />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
