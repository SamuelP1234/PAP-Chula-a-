// Spike PLA-009 — prova mínima MapLibre RN em dev build Expo.
// Style de demonstração apenas para o spike; a fonte de tiles final decide-se
// com licença/quota e atribuição (ver 06_FASE0 §3.2).
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";
import { Camera, Map } from "@maplibre/maplibre-react-native";

export default function App() {
  return (
    <View style={styles.container}>
      <Map
        style={styles.map}
        mapStyle="https://demotiles.maplibre.org/style.json"
      >
        <Camera
          initialViewState={{ center: [-9.1427, 38.7143], zoom: 12 }}
        />
      </Map>
      <Text style={styles.label}>SPIKE PLA-009 · MapLibre · Lisboa</Text>
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  map: { flex: 1 },
  label: {
    position: "absolute",
    top: 48,
    alignSelf: "center",
    color: "#fff",
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    overflow: "hidden",
    fontWeight: "600",
  },
});
