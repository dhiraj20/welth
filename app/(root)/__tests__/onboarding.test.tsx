import { useUser } from "@clerk/expo";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useRouter } from "expo-router";

import { useSupabase } from "@/hooks/useSupabase";
import { useUserStore } from "@/store/useStore";

import OnboardingScreen from "../onboarding";

jest.mock("@clerk/expo", () => ({
  useUser: jest.fn(),
}));

jest.mock("expo-router", () => ({
  useRouter: jest.fn(),
}));

jest.mock("@/hooks/useSupabase", () => ({
  useSupabase: jest.fn(),
}));

jest.mock("@/store/useStore", () => ({
  useUserStore: jest.fn(),
}));

// Keep the real `ALL_CURRENCIES` export (used to pick the default currency)
// but stub the modal UI with simple, testable controls.
jest.mock("@/components/currencyPicker", () => {
  const actual = jest.requireActual("@/components/currencyPicker");
  const { Text, TouchableOpacity, View } = require("react-native");

  return {
    ...actual,
    CurrencyPicker: ({
      visible,
      onSelect,
      onClose,
    }: {
      visible: boolean;
      onSelect: (value: { code: string; name: string; symbol: string }) => void;
      onClose: () => void;
    }) => {
      if (!visible) return null;
      return (
        <View testID="currency-picker-modal">
          <TouchableOpacity
            testID="select-usd-currency"
            onPress={() =>
              onSelect({ code: "USD", name: "US Dollar", symbol: "$" })
            }
          >
            <Text>Select USD</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="close-currency-picker" onPress={onClose}>
            <Text>Close</Text>
          </TouchableOpacity>
        </View>
      );
    },
  };
});

type SupabaseTableResponses = {
  users?: { update?: { error: unknown } };
  accounts?: {
    select?: { data: unknown; error: unknown };
    update?: { error: unknown };
  };
  transactions?: { insert?: { error: unknown } };
};

/**
 * Builds a minimal chainable Supabase mock covering the query shapes used by
 * `handleSave` in onboarding.tsx:
 *   - from("users").update(...).eq(...)
 *   - from("accounts").select(...).eq(...).eq(...).single()
 *   - from("transactions").insert(...)
 *   - from("accounts").update(...).eq(...)
 *
 * Because `handleSave` always awaits each query before starting the next
 * one, a single mutable "current table/operation" pointer is enough to
 * resolve each awaited chain to the right canned response.
 */
function createSupabaseMock(responses: SupabaseTableResponses) {
  let currentTable: keyof SupabaseTableResponses | null = null;
  let currentOperation: "select" | "update" | "insert" | null = null;

  const select = jest.fn(() => {
    currentOperation = "select";
    return builder;
  });
  const update = jest.fn(() => {
    currentOperation = "update";
    return builder;
  });
  const insert = jest.fn(() => {
    currentOperation = "insert";
    return builder;
  });
  const eq = jest.fn(() => builder);
  const single = jest.fn(() => builder);

  const builder: any = {
    select,
    update,
    insert,
    eq,
    single,
    then: (resolve: (value: unknown) => unknown, reject: (reason?: unknown) => unknown) => {
      const tableResponses = currentTable
        ? (responses as any)[currentTable] ?? {}
        : {};
      const result = currentOperation
        ? tableResponses[currentOperation] ?? { data: null, error: null }
        : { data: null, error: null };
      return Promise.resolve(result).then(resolve, reject);
    },
  };

  const from = jest.fn((table: keyof SupabaseTableResponses) => {
    currentTable = table;
    currentOperation = null;
    return builder;
  });

  return { from, select, update, insert, eq, single };
}

describe("OnboardingScreen", () => {
  const mockReplace = jest.fn();
  const mockSetCurrency = jest.fn();
  const mockSetNeedsOnboarding = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    (useUser as jest.Mock).mockReturnValue({ user: { id: "user_123" } });
    (useRouter as jest.Mock).mockReturnValue({ replace: mockReplace });
    (useUserStore as unknown as jest.Mock).mockImplementation(
      (selector: (state: Record<string, unknown>) => unknown) =>
        selector({
          currency: "INR",
          setCurrency: mockSetCurrency,
          needsOnboarding: null,
          setNeedsOnboarding: mockSetNeedsOnboarding,
        }),
    );
  });

  function mockSupabaseResponses(responses: SupabaseTableResponses) {
    const supabaseMock = createSupabaseMock(responses);
    (useSupabase as jest.Mock).mockReturnValue(supabaseMock);
    return supabaseMock;
  }

  describe("rendering", () => {
    it("renders the form with the default currency and starting balance input", () => {
      mockSupabaseResponses({});
      render(<OnboardingScreen />);

      expect(screen.getByText("Let's get started")).toBeTruthy();
      expect(screen.getByPlaceholderText("eg. 50000")).toBeTruthy();
      expect(screen.getByText(/INR/)).toBeTruthy();
      expect(screen.getByText("Get Started")).toBeTruthy();
    });
  });

  describe("form validation", () => {
    it("shows a validation error and does not call supabase when starting balance is empty", async () => {
      const supabaseMock = mockSupabaseResponses({});
      render(<OnboardingScreen />);

      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(
          screen.getByText("Please enter a starting balance"),
        ).toBeTruthy(),
      );
      expect(supabaseMock.from).not.toHaveBeenCalled();
    });

    it("shows a validation error for a non-numeric starting balance", async () => {
      const supabaseMock = mockSupabaseResponses({});
      render(<OnboardingScreen />);

      fireEvent.changeText(screen.getByPlaceholderText("eg. 50000"), "abc");
      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(screen.getByText("Please enter a valid string")).toBeTruthy(),
      );
      expect(supabaseMock.from).not.toHaveBeenCalled();
    });

    it("shows a validation error for a zero or negative starting balance", async () => {
      const supabaseMock = mockSupabaseResponses({});
      render(<OnboardingScreen />);

      fireEvent.changeText(screen.getByPlaceholderText("eg. 50000"), "0");
      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(screen.getByText("Please enter a valid string")).toBeTruthy(),
      );
      expect(supabaseMock.from).not.toHaveBeenCalled();
    });
  });

  describe("handleSave - success", () => {
    it("updates currency, fetches the default account, records the transaction, updates the balance, and navigates", async () => {
      const supabaseMock = mockSupabaseResponses({
        users: { update: { error: null } },
        accounts: {
          select: { data: { id: "acc_1", balance: 500 }, error: null },
          update: { error: null },
        },
        transactions: { insert: { error: null } },
      });

      render(<OnboardingScreen />);

      fireEvent.changeText(screen.getByPlaceholderText("eg. 50000"), "1,000");
      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(mockReplace).toHaveBeenCalledWith("/(root)/(tabs)"),
      );

      expect(supabaseMock.from).toHaveBeenNthCalledWith(1, "users");
      expect(supabaseMock.update).toHaveBeenNthCalledWith(1, {
        currency: "INR",
      });
      expect(supabaseMock.eq).toHaveBeenNthCalledWith(1, "clerk_id", "user_123");

      expect(supabaseMock.from).toHaveBeenNthCalledWith(2, "accounts");
      expect(supabaseMock.select).toHaveBeenCalledWith("id,balance");
      expect(supabaseMock.eq).toHaveBeenNthCalledWith(2, "user_id", "user_123");
      expect(supabaseMock.eq).toHaveBeenNthCalledWith(3, "is_default", true);

      expect(supabaseMock.from).toHaveBeenNthCalledWith(3, "transactions");
      expect(supabaseMock.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: "user_123",
          account_id: "acc_1",
          type: "INCOME",
          amount: 1000,
          category: "other_income",
          description: "Starting balance",
          input_method: "MANUAL",
        }),
      );

      expect(supabaseMock.from).toHaveBeenNthCalledWith(4, "accounts");
      expect(supabaseMock.update).toHaveBeenNthCalledWith(2, { balance: 1500 });
      expect(supabaseMock.eq).toHaveBeenNthCalledWith(4, "id", "acc_1");

      expect(mockSetCurrency).toHaveBeenCalledWith("INR");
      expect(mockSetNeedsOnboarding).toHaveBeenCalledWith(false);
    });
  });

  describe("handleSave - error paths", () => {
    it("shows an error and stops when updating the user currency fails", async () => {
      const supabaseMock = mockSupabaseResponses({
        users: { update: { error: { message: "update failed" } } },
      });

      render(<OnboardingScreen />);
      fireEvent.changeText(screen.getByPlaceholderText("eg. 50000"), "1000");
      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(
          screen.getByText(
            "[update Error] - Something wen't wrong. Please try again",
          ),
        ).toBeTruthy(),
      );

      expect(supabaseMock.from).toHaveBeenCalledTimes(1);
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it("shows an account fetch error and does not log it to the console", async () => {
      const consoleLogSpy = jest
        .spyOn(console, "log")
        .mockImplementation(() => {});

      const supabaseMock = mockSupabaseResponses({
        users: { update: { error: null } },
        accounts: {
          select: { data: null, error: { message: "no default account" } },
        },
      });

      render(<OnboardingScreen />);
      fireEvent.changeText(screen.getByPlaceholderText("eg. 50000"), "1000");
      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(
          screen.getByText(
            "[accountFetchError] Something wen't wrong. Please try again",
          ),
        ).toBeTruthy(),
      );

      expect(supabaseMock.from).toHaveBeenCalledTimes(2);
      expect(mockReplace).not.toHaveBeenCalled();
      // Regression check for this PR: the debug `console.log(accountFetchError)`
      // call was removed and must not reappear.
      expect(consoleLogSpy).not.toHaveBeenCalled();

      consoleLogSpy.mockRestore();
    });

    it("shows an account fetch error when no default account is found, even without a supabase error", async () => {
      const supabaseMock = mockSupabaseResponses({
        users: { update: { error: null } },
        accounts: { select: { data: null, error: null } },
      });

      render(<OnboardingScreen />);
      fireEvent.changeText(screen.getByPlaceholderText("eg. 50000"), "1000");
      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(
          screen.getByText(
            "[accountFetchError] Something wen't wrong. Please try again",
          ),
        ).toBeTruthy(),
      );

      expect(supabaseMock.from).toHaveBeenCalledTimes(2);
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it("shows an error when recording the starting balance transaction fails", async () => {
      const supabaseMock = mockSupabaseResponses({
        users: { update: { error: null } },
        accounts: {
          select: { data: { id: "acc_1", balance: 0 }, error: null },
        },
        transactions: { insert: { error: { message: "insert failed" } } },
      });

      render(<OnboardingScreen />);
      fireEvent.changeText(screen.getByPlaceholderText("eg. 50000"), "1000");
      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(
          screen.getByText("Something went wrong. Please try again."),
        ).toBeTruthy(),
      );

      expect(supabaseMock.from).toHaveBeenCalledTimes(3);
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it("shows an error when updating the account balance fails", async () => {
      const supabaseMock = mockSupabaseResponses({
        users: { update: { error: null } },
        accounts: {
          select: { data: { id: "acc_1", balance: 0 }, error: null },
          update: { error: { message: "balance update failed" } },
        },
        transactions: { insert: { error: null } },
      });

      render(<OnboardingScreen />);
      fireEvent.changeText(screen.getByPlaceholderText("eg. 50000"), "1000");
      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(
          screen.getByText("Something went wrong. Please try again."),
        ).toBeTruthy(),
      );

      expect(supabaseMock.from).toHaveBeenCalledTimes(4);
      expect(mockReplace).not.toHaveBeenCalled();
      expect(mockSetCurrency).not.toHaveBeenCalled();
    });
  });

  describe("error state clearing", () => {
    it("clears a previously shown error message when the starting balance is edited", async () => {
      mockSupabaseResponses({
        users: { update: { error: { message: "update failed" } } },
      });

      render(<OnboardingScreen />);
      const input = screen.getByPlaceholderText("eg. 50000");

      fireEvent.changeText(input, "1000");
      fireEvent.press(screen.getByText("Get Started"));

      await waitFor(() =>
        expect(
          screen.getByText(
            "[update Error] - Something wen't wrong. Please try again",
          ),
        ).toBeTruthy(),
      );

      fireEvent.changeText(input, "2000");

      expect(
        screen.queryByText(
          "[update Error] - Something wen't wrong. Please try again",
        ),
      ).toBeNull();
    });
  });

  describe("currency picker", () => {
    it("opens the currency picker and updates the selected currency", () => {
      mockSupabaseResponses({});
      render(<OnboardingScreen />);

      expect(screen.queryByTestId("currency-picker-modal")).toBeNull();

      fireEvent.press(screen.getByText(/INR/));
      expect(screen.getByTestId("currency-picker-modal")).toBeTruthy();

      fireEvent.press(screen.getByTestId("select-usd-currency"));

      expect(screen.queryByTestId("currency-picker-modal")).toBeNull();
      expect(screen.getByText(/USD/)).toBeTruthy();
    });

    it("closes the currency picker without changing the currency when dismissed", () => {
      mockSupabaseResponses({});
      render(<OnboardingScreen />);

      fireEvent.press(screen.getByText(/INR/));
      expect(screen.getByTestId("currency-picker-modal")).toBeTruthy();

      fireEvent.press(screen.getByTestId("close-currency-picker"));

      expect(screen.queryByTestId("currency-picker-modal")).toBeNull();
      expect(screen.getByText(/INR/)).toBeTruthy();
    });
  });
});