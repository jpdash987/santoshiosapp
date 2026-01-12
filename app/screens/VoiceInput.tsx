import Voice, { SpeechResultsEvent } from '@react-native-voice/voice';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View
} from 'react-native';

interface VoiceInputProps {
  onResult: (text: string) => void;
}

const VoiceInput: React.FC<VoiceInputProps> = ({ onResult }) => {
  const [isListening, setIsListening] = useState(false);
  const [tempResult, setTempResult] = useState(""); 

  useEffect(() => {
    // 1. Listen for "Partial" results (Streaming text)
    // This fixes the issue of missing long sentences
    Voice.onSpeechPartialResults = (e: SpeechResultsEvent) => {
      if (e.value && e.value[0]) {
        setTempResult(e.value[0]);
      }
    };

    // 2. Listen for "Final" results
    Voice.onSpeechResults = (e: SpeechResultsEvent) => {
      if (e.value && e.value[0]) {
        setTempResult(e.value[0]);
      }
    };

    Voice.onSpeechError = (e) => {
      console.log('Speech Error:', e);
      // Even on error, try to save what we heard so far
      stopListening(); 
    };

    return () => {
      Voice.destroy().then(Voice.removeAllListeners);
    };
  }, [tempResult]); 

  const startListening = async () => {
    try {
      setTempResult(""); 
      setIsListening(true);
      await Voice.start('en-US');
    } catch (e) {
      console.error(e);
      setIsListening(false);
    }
  };

  const stopListening = async () => {
    try {
      await Voice.stop();
      setIsListening(false);
      
      // Commit the buffer to the parent
      if (tempResult.trim().length > 0) {
        // Capitalize first letter
        const final = tempResult.charAt(0).toUpperCase() + tempResult.slice(1);
        onResult(final);
      }
      setTempResult(""); 
    } catch (e) {
      console.error(e);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  return (
    <View style={{ alignItems: 'flex-end' }}> 
      <Pressable
        onPress={toggleListening}
        style={[
          styles.micButton,
          isListening ? styles.micActive : styles.micInactive
        ]}
      >
        {isListening ? (
          <ActivityIndicator color="#EF4444" size="small" /> 
        ) : (
          <Text style={styles.micIcon}>🎤</Text>
        )}
      </Pressable>

      {/* LIVE PREVIEW: Shows text while speaking so user knows it's working */}
      {isListening && tempResult.length > 0 && (
        <View style={styles.previewBubble}>
          <Text style={styles.previewText} numberOfLines={1}>
            {tempResult}...
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  micButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    borderWidth: 1,
  },
  micInactive: {
    backgroundColor: '#25282B',
    borderColor: '#3A3D40',
  },
  micActive: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: '#EF4444',
  },
  micIcon: {
    fontSize: 18,
  },
  previewBubble: {
    position: 'absolute',
    top: 42, // Shows just below the mic
    right: 0,
    backgroundColor: '#333',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    zIndex: 10,
    minWidth: 100,
    maxWidth: 200,
  },
  previewText: {
    color: '#E5E7EB',
    fontSize: 10,
    fontStyle: 'italic'
  }
});

export default VoiceInput;