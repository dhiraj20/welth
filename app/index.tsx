// import {
//   FlatList,
//   Text,
//   TextInput,
//   TouchableOpacity,
//   View,
// } from "react-native";
// import { SafeAreaView } from "react-native-safe-area-context";

// const items = [
//   {
//     id: 1,
//     title: "Modern Apartment",
//     city: "Bangalore",
//     price: 2500000,
//   },
//   {
//     id: 2,
//     title: "Luxury Villa",
//     city: "Mumbai",
//     price: 7500000,
//   },
//   {
//     id: 3,
//     title: "Cozy House",
//     city: "Pune",
//     price: 4200000,
//   },
//   {
//     id: 4,
//     title: "Beachside Home",
//     city: "Goa",
//     price: 6800000,
//   },
//   {
//     id: 5,
//     title: "Family Apartment",
//     city: "Hyderabad",
//     price: 3500000,
//   },
// ];

// export default function Index() {
//   return (
//     <SafeAreaView className="flex-1 bg-white p-4">
//       <View style={{ padding: 20 }}>
//         <Text style={{ fontSize: 20 }}>
//           Edit app/index.tsx to edit this screen. Hello world!
//         </Text>
//         <TextInput
//           placeholder="Enter text here..."
//           placeholderTextColor="#888"
//         />
//         <TouchableOpacity>
//           <Text
//             onPress={() => alert("Search button pressed!")}
//             style={{
//               backgroundColor: "blue",
//               color: "white",
//               padding: 10,
//               borderRadius: 5,
//             }}
//           >
//             Search
//           </Text>
//         </TouchableOpacity>
//         <FlatList
//           data={items}
//           keyExtractor={(item) => item.id.toString()}
//           contentContainerStyle={{ padding: 26 }}
//           renderItem={({ item }) => (
//             <View
//               style={{
//                 padding: 10,
//                 borderBottomWidth: 1,
//                 borderBottomColor: "#ccc",
//               }}
//             >
//               <Text style={{ fontSize: 18, fontWeight: "bold" }}>
//                 {item.title}
//               </Text>
//               <Text>{item.city}</Text>
//               <Text>Price: ${item.price.toLocaleString()}</Text>
//             </View>
//           )}
//         />
//       </View>
//     </SafeAreaView>
//   );
// }

import { useAuth } from "@clerk/expo";
import { Redirect } from "expo-router";

export default function Index() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return null; // or a loading indicator
  }

  if (isSignedIn) {
    return <Redirect href="/(root)/(tabs)" />;
  }

  return <Redirect href="/sign-up" />;
}
