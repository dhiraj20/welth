import {
    CodeFormSchema,
    codeSchema,
    SignUpFormSchema,
    signUpSchema,
} from "@/lib/schemas/auth";
import { useAuth, useSignUp } from "@clerk/expo";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useRouter } from "expo-router";
import React, { useState } from "react";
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

export default function SignUpScreen() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const { isSignedIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const isLoading = fetchStatus === "fetching";

  const {
    control,
    handleSubmit,
    formState: { errors: formErrors },
  } = useForm<SignUpFormSchema>({
    resolver: zodResolver(signUpSchema),
    mode: "onBlur",
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
    },
  });

  const {
    control: codeControl,
    handleSubmit: handleCodeSubmit,
    formState: { errors: codeErrors },
  } = useForm<CodeFormSchema>({
    resolver: zodResolver(codeSchema),
    mode: "onBlur",
    defaultValues: {
      code: "",
    },
  });

  const onSignUpPress = async (values: SignUpFormSchema) => {
    setEmail(values.email);
    const { error } = await signUp.password({
      emailAddress: values.email,
      password: values.password,
      firstName: values.firstName,
      lastName: values.lastName,
    });
    if (error) {
      console.log(JSON.stringify(error, null, 2));
      return;
    }
    if (!error) {
      await signUp.verifications.sendEmailCode();
    }
  };

  const onVerifyPress = async (values: CodeFormSchema) => {
    await signUp.verifications.verifyEmailCode({ code: values.code });
    if (signUp.status === "complete") {
      await signUp.finalize({
        navigate: ({ session, decorateUrl }) => {
          const url = decorateUrl("/");
          router.replace(url as any);
        },
      });
    } else {
      console.error("Sign-up attempt not complete.", signUp);
    }
  };

  if (signUp.status === "complete" || isSignedIn) {
    return null;
  }

  if (
    signUp.status === "missing_requirements" &&
    signUp.unverifiedFields.includes("email_address") &&
    signUp.missingFields.length === 0
  ) {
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
          <Text className="text-brand-text-muted text-base mb-8">
            We sent a code to {email}
          </Text>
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
            onPress={() => signUp.verifications.sendEmailCode()}
          >
            <Text className="text-white text-semibold text-base">
              I need a new code
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            className="w-full bg-brand-blue py-4 rounded-xl items-center my-4"
            onPress={() => signUp.reset()}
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
      <View className="flex-1 justify-center px-6 -mt-16">
        <Image
          source={require("@/assets/images/welth.png")}
          className="w-36 h-16 mb-8"
          resizeMode="contain"
        />
        <Text className="text-3xl font-bold text-[#1A1D26] mb-2">
          Create Account
        </Text>
        <Text className="text-brand-text-muted text-base mb-8">
          Track our money, powered by AI
        </Text>

        <View className="flex-row gap-3 mb-2">
          <Controller
            name="firstName"
            control={control}
            render={({ field: { value, onChange } }) => {
              return (
                <TextInput
                  className="flex-1 border border-[#E8E6DF] bg-white rounded-xl px-4 py-3 text-[#1A1D26]"
                  placeholder="First Name"
                  placeholderTextColor="#8A8D96"
                  value={value}
                  onChangeText={onChange}
                  autoCapitalize="words"
                />
              );
            }}
          />
          <Controller
            name="lastName"
            control={control}
            render={({ field: { value, onChange } }) => {
              return (
                <TextInput
                  className="flex-1 border border-[#E8E6DF] bg-white rounded-xl px-4 py-3 text-[#1A1D26]"
                  placeholder="Last Name"
                  placeholderTextColor="#8A8D96"
                  value={value}
                  onChangeText={onChange}
                  autoCapitalize="words"
                />
              );
            }}
          />
        </View>
        {(formErrors.firstName || formErrors.lastName) && (
          <Text className="text-brand-coral mb-4 text-sm">
            {formErrors.firstName?.message || formErrors.lastName?.message}
          </Text>
        )}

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
        {formErrors.email && (
          <Text className="text-brand-coral mb-4 text-sm">
            {formErrors.email?.message}
          </Text>
        )}
        {errors.fields?.emailAddress && (
          <Text className="text-brand-coral mb-4 text-sm">
            {errors.fields.emailAddress.message}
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
          <Text className="text-brand-coral mb-4 text-sm">
            {formErrors.password?.message}
          </Text>
        )}
        {errors.fields?.password && (
          <Text className="text-brand-coral mb-4 text-sm">
            {errors.fields.password.message}
          </Text>
        )}

        <TouchableOpacity
          className="w-full bg-brand-blue py-4 rounded-xl items-center my-4"
          onPress={handleSubmit(onSignUpPress)}
        >
          {isLoading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white text-semibold text-base">Sign Up</Text>
          )}
        </TouchableOpacity>

        {/* Already have a account */}
        <View className="flex-row justify-center">
          <Text className="text-brand-text-muted">
            Already have an account?{" "}
          </Text>
          <Link href="/sign-in" className="text-brand-blue font-semibold">
            Sign In
          </Link>
        </View>

        {/* Required by clerk for captcha protection */}
        <View nativeID="clerk-captcha" />
      </View>
    </KeyboardAvoidingView>
  );
}
