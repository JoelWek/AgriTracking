import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Image } from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { initDatabase, saveRecordOffline, getPendingRecords } from './database';
import { runPlantAIDiagnostics, AIDiagnosisResult } from './aiEngine';

export default function App() {
  const [farmerName, setFarmerName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [county, setCounty] = useState('Uasin Gishu'); // Hardcoded operational zone priority
  const [cropType, setCropType] = useState('');
  const [livestockCount, setLivestockCount] = useState('');
  
  // Advanced State hooks for image acquisition and predictive diagnostics
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AIDiagnosisResult | null>(null);
  const [processingAI, setProcessingAI] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    initDatabase();
    updatePendingBadgeCount();
    // Programmatically secure Android Hardware OS Permission tokens at boot
    (async () => {
      await Location.requestForegroundPermissionsAsync();
      await ImagePicker.requestCameraPermissionsAsync();
    })();
  }, []);

  const updatePendingBadgeCount = () => {
    setPendingCount(getPendingRecords().length);
  };

  /**
   * Activates native device camera hardware to sample seedling/crop infection footprints
   */
  const capturePlantPhoto = async () => {
    let result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      const selectedImageUri = result.assets[0].uri;
      setImageUri(selectedImageUri);
      
      // Send image payload matrix to the inference layer immediately
      setProcessingAI(true);
      const diagnosis = await runPlantAIDiagnostics(selectedImageUri, cropType || "generic");
      setAiResult(diagnosis);
      setProcessingAI(false);
    }
  };

  /**
   * Validates input parameters and saves the diagnostic bundle locally
   */
  const handleFormSubmission = async () => {
    if (!farmerName || !nationalId) {
      Alert.alert('Validation Error', 'Farmer Registration Name and National ID are mandatory core fields.');
      return;
    }

    try {
      let gpsLocation = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      
      saveRecordOffline({
        farmer_name: farmerName,
        national_id: nationalId,
        county: county,
        crop_type: cropType,
        livestock_count: parseInt(livestockCount) || 0,
        latitude: gpsLocation.coords.latitude,
        longitude: gpsLocation.coords.longitude,
        image_uri: imageUri || undefined,
        ai_diagnosis: aiResult?.diseaseName,
        agrochemical_solution: aiResult?.agrochemicalSolution
      });

      Alert.alert('Record Logged', 'Agronomic data, GPS tags, and AI diagnosis saved safely to offline storage.');
      
      // Reset form variables for the next field record
      setFarmerName('');
      setNationalId('');
      setCropType('');
      setLivestockCount('');
      setImageUri(null);
      setAiResult(null);
      updatePendingBadgeCount();
    } catch (error) {
      Alert.alert('Operational Failure', 'Could not save field transaction safely.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.header}>Agronomic Field Tracking System</Text>
      <Text style={styles.subHeader}>Integrated Deep Learning Architecture</Text>

      <View style={styles.badgeContainer}>
        <Text style={styles.badgeText}>Offline Records in Local Queue: {pendingCount}</Text>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.label}>Farmer Registration Name</Text>
        <TextInput style={styles.input} value={farmerName} onChangeText={setFarmerName} placeholder="Enter full name" />

        <Text style={styles.label}>National Identification Number</Text>
        <TextInput style={styles.input} value={nationalId} onChangeText={setNationalId} placeholder="ID Number" keyboardType="numeric" />

        <Text style={styles.label}>Crop / Seedling Classification</Text>
        <TextInput style={styles.input} value={cropType} onChangeText={setCropType} placeholder="e.g. Maize, Tomato, Wheat" />

        <Text style={styles.label}>Plant Diagnostic Crop Photo</Text>
        <TouchableOpacity style={styles.buttonCamera} onPress={capturePlantPhoto}>
          <Text style={styles.btnText}>📸 Capture Infected Seedling/Plant</Text>
        </TouchableOpacity>

        {imageUri && <Image source={{ uri: imageUri }} style={styles.previewImage} />}

        {processingAI && (
          <View style={styles.aiLoadingContainer}>
            <ActivityIndicator size="small" color="#4299e1" />
            <Text style={styles.aiLoadingText}>Executing Computer Vision Processing...</Text>
          </View>
        )}

        {/* Diagnostic Results Presentation Terminal */}
        {aiResult && (
          <View style={styles.aiResultBox}>
            <Text style={styles.aiResultTitle}>🔍 System AI Prescriptive Output:</Text>
            <Text style={styles.aiText}><Text style={styles.boldText}>Identified Target:</Text> {aiResult.diseaseName}</Text>
            <Text style={styles.aiText}><Text style={styles.boldText}>Agrochemical Cure:</Text> {aiResult.agrochemicalSolution}</Text>
            <Text style={styles.aiText}><Text style={styles.boldText}>Counter Measures:</Text> {aiResult.culturalControl}</Text>
          </View>
        )}

        <TouchableOpacity style={styles.buttonSubmit} onPress={handleFormSubmission}>
          <Text style={styles.btnText}>Commit Field Record & Treatment</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#f4f6f9', paddingTop: 50 },
  header: { fontSize: 20, fontWeight: 'bold', color: '#1a202c', textAlign: 'center' },
  subHeader: { fontSize: 13, color: '#718096', textAlign: 'center', marginBottom: 15 },
  badgeContainer: { backgroundColor: '#cbd5e0', padding: 10, borderRadius: 8, marginBottom: 15, alignItems: 'center' },
  badgeText: { fontWeight: '700', color: '#2d3748' },
  formCard: { backgroundColor: '#fff', padding: 20, borderRadius: 12, elevation: 3 },
  label: { fontWeight: '600', color: '#4a5568', marginBottom: 4, marginTop: 10 },
  input: { borderWidth: 1, borderColor: '#cbd5e0', borderRadius: 6, padding: 8, fontSize: 16, backgroundColor: '#fafafa' },
  buttonCamera: { backgroundColor: '#4a5568', padding: 12, borderRadius: 8, marginTop: 5, alignItems: 'center' },
  previewImage: { width: '100%', height: 200, borderRadius: 8, marginTop: 10, resizeMode: 'cover' },
  aiLoadingContainer: { flexDirection: 'row', alignItems: 'center', marginTop: 10, justifyContent: 'center' },
  aiLoadingText: { marginLeft: 8, color: '#4299e1', fontWeight: '500' },
  aiResultBox: { backgroundColor: '#f0fff4', borderColor: '#38a169', borderWidth: 1, borderRadius: 8, padding: 15, marginTop: 15 },
  aiResultTitle: { fontWeight: 'bold', color: '#276749', fontSize: 15, marginBottom: 5 },
  aiText: { fontSize: 14, color: '#2f855a', marginTop: 3 },
  boldText: { fontWeight: '700' },
  buttonSubmit: { backgroundColor: '#2b6cb0', padding: 14, borderRadius: 8, marginTop: 20, alignItems: 'center' },
  btnText: { color: '#fff', fontSize: 15, fontWeight: 'bold' }
});