import { Platform, ScrollView, ScrollViewProps } from "react-native";

type KeyboardAwareScrollViewComponent = React.ComponentType<ScrollViewProps>;
type Props = ScrollViewProps;

function getKeyboardAwareScrollView(): KeyboardAwareScrollViewComponent | null {
  try {
    const module = require("react-native-keyboard-controller");
    return module.KeyboardAwareScrollView as KeyboardAwareScrollViewComponent;
  } catch {
    return null;
  }
}

export function KeyboardAwareScrollViewCompat({
  children,
  keyboardShouldPersistTaps = "handled",
  ...props
}: Props) {
  const KeyboardAwareScrollView = getKeyboardAwareScrollView();

  if (Platform.OS === "web" || !KeyboardAwareScrollView) {
    return (
      <ScrollView keyboardShouldPersistTaps={keyboardShouldPersistTaps} {...props}>
        {children}
      </ScrollView>
    );
  }
  return (
    <KeyboardAwareScrollView
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      {...props}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}
