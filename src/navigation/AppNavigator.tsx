import React, { useState, useEffect } from 'react';
import { View, StyleSheet, BackHandler } from 'react-native';
import HomeScreen from '../features/products/views/screens/HomeScreen';
import ProductDetailScreen from '../features/products/views/screens/ProductDetailScreen';
import EventDetailScreen from '../features/events/views/screens/EventDetailScreen';
import AccountInfoScreen from '../features/auth/views/screens/AccountInfoScreen';
import UserProductsScreen from '../features/products/views/screens/UserProductsScreen';
import UserEventsScreen from '../features/events/views/screens/UserEventsScreen';
import InboxScreen from '../features/auth/views/screens/InboxScreen';
import LanguageScreen from '../features/auth/views/screens/LanguageScreen';
import LoginModal from '../features/auth/views/LoginModal';
import LetterDetailScreen from '../features/letters/views/screens/LetterDetailScreen';
import LetterRequestFormScreen from '../features/letters/views/screens/LetterRequestFormScreen';
import MyLettersScreen from '../features/letters/views/screens/MyLettersScreen';
import LetterRequestDetailScreen from '../features/letters/views/screens/LetterRequestDetailScreen';
import { Product } from '../features/products/models/Product.model';
import { EventItem } from '../features/events/models/Event.model';
import {
  LetterRequest,
  LetterService,
} from '../features/letters/models/Letter.model';
import { useAuthController } from '../features/auth/controllers/auth.controller';
import AppUpdateModal from '../shared/components/AppUpdateModal';
import {
  checkAppUpdate,
  VersionCheckResult,
} from '../shared/services/version.service';

type Screen =
  | 'home'
  | 'product_detail'
  | 'event_detail'
  | 'letter_detail'
  | 'letter_form'
  | 'my_letters'
  | 'letter_request_detail'
  | 'account_info'
  | 'user_products'
  | 'user_events'
  | 'inbox'
  | 'language';

type PendingAuthAction = {
  type: 'apply_letter';
  service: LetterService;
} | null;

/**
 * AppNavigator
 * - Mengelola navigasi stack antar layar:
 *   • Layar Utama: HomeScreen (Produk, Acara, Surat, Profil)
 *   • Detail: ProductDetail, EventDetail, LetterDetail, LetterRequestForm, MyLetters, LetterRequestDetail
 *   • Sub-halaman Profil: AccountInfo, UserProducts, UserEvents, Inbox, Language
 * - Menjaga HomeScreen tetap ter-mount di memori agar tab aktif & posisi scroll tidak reset
 * - Menghandle tombol hardware Back Android secara berurutan sesuai tumpukan riwayat (stack)
 * - Memeriksa pembaruan versi real dari Firestore (/app_config/version) saat aplikasi dibuka
 */
const AppNavigator: React.FC = () => {
  const [authState, authActions] = useAuthController();
  const [screenStack, setScreenStack] = useState<Screen[]>(['home']);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [selectedLetterService, setSelectedLetterService] =
    useState<LetterService | null>(null);
  const [selectedLetterRequest, setSelectedLetterRequest] =
    useState<LetterRequest | null>(null);

  // Modal Login untuk alur Surat (Ajukan Surat Online / Surat Saya)
  const [letterLoginModalVisible, setLetterLoginModalVisible] = useState(false);
  const [pendingAuthAction, setPendingAuthAction] =
    useState<PendingAuthAction>(null);

  // State pembaruan versi aplikasi dari Firestore
  const [updateInfo, setUpdateInfo] = useState<VersionCheckResult | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);

  // ─── Cek Pembaruan Versi Otomatis saat Startup ─────────
  useEffect(() => {
    checkAppUpdate().then(result => {
      setUpdateInfo(result);
      if (result.hasUpdate || result.forceUpdate) {
        setShowUpdateModal(true);
      }
    });
  }, []);

  const currentScreen = screenStack[screenStack.length - 1];

  const navigateTo = (screen: Screen) => {
    setScreenStack(prev => [...prev, screen]);
  };

  const navigateBack = () => {
    setScreenStack(prev => {
      if (prev.length > 1) {
        return prev.slice(0, prev.length - 1);
      }
      return prev;
    });
  };

  // Lanjutkan aksi tertunda setelah user berhasil login Google
  useEffect(() => {
    if (authState.user && letterLoginModalVisible) {
      setLetterLoginModalVisible(false);
      if (pendingAuthAction?.type === 'apply_letter') {
        setSelectedLetterService(pendingAuthAction.service);
        setPendingAuthAction(null);
        navigateTo('letter_form');
      }
    }
  }, [authState.user, letterLoginModalVisible, pendingAuthAction]);

  // ─── Android Hardware Back Button Handler ───────────────
  useEffect(() => {
    const onBackPress = () => {
      if (showUpdateModal && updateInfo?.forceUpdate) {
        return true;
      }
      if (screenStack.length > 1) {
        navigateBack();
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      onBackPress,
    );

    return () => subscription.remove();
  }, [screenStack.length, showUpdateModal, updateInfo?.forceUpdate]);

  // ─── Detail Navigations ─────────────────────────────────
  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    navigateTo('product_detail');
  };

  const handleSelectEvent = (event: EventItem) => {
    setSelectedEvent(event);
    navigateTo('event_detail');
  };

  const handleSelectLetterService = (service: LetterService) => {
    setSelectedLetterService(service);
    navigateTo('letter_detail');
  };

  const handleApplyLetterOnline = (service: LetterService) => {
    setSelectedLetterService(service);
    if (!authState.user) {
      setPendingAuthAction({ type: 'apply_letter', service });
      setLetterLoginModalVisible(true);
      return;
    }
    navigateTo('letter_form');
  };

  const handleSelectLetterRequest = (request: LetterRequest) => {
    setSelectedLetterRequest(request);
    navigateTo('letter_request_detail');
  };

  const handleFormSuccessToMyLetters = () => {
    setScreenStack(['home', 'my_letters']);
  };

  const handleBackToHomeCatalog = () => {
    setScreenStack(['home']);
  };

  // ─── Render ─────────────────────────────────────────────
  return (
    <View style={styles.container}>
      {/* Layar Utama HomeScreen selalu terpasang agar state tab & scroll terjaga */}
      <HomeScreen
        onSelectProduct={handleSelectProduct}
        onSelectEvent={handleSelectEvent}
        onSelectLetterService={handleSelectLetterService}
        onNavigateToMyLetters={() => navigateTo('my_letters')}
        onNavigateToAccountInfo={() => navigateTo('account_info')}
        onNavigateToProducts={() => navigateTo('user_products')}
        onNavigateToEvents={() => navigateTo('user_events')}
        onNavigateToInbox={() => navigateTo('inbox')}
        onNavigateToLanguage={() => navigateTo('language')}
      />

      {/* Overlay Layar Detail Layanan Surat (Screen 2) */}
      {currentScreen === 'letter_detail' && selectedLetterService && (
        <View style={StyleSheet.absoluteFill}>
          <LetterDetailScreen
            service={selectedLetterService}
            onBack={navigateBack}
            onApplyOnline={handleApplyLetterOnline}
          />
        </View>
      )}

      {/* Overlay Layar Form Pengajuan Surat Dinamis (Screen 3) */}
      {currentScreen === 'letter_form' && selectedLetterService && (
        <View style={StyleSheet.absoluteFill}>
          <LetterRequestFormScreen
            service={selectedLetterService}
            onBack={navigateBack}
            onSuccessNavigateToMyLetters={handleFormSuccessToMyLetters}
            onBackToCatalog={handleBackToHomeCatalog}
          />
        </View>
      )}

      {/* Overlay Layar Riwayat & Tracking Surat Saya (Screen 4) */}
      {currentScreen === 'my_letters' && (
        <View style={StyleSheet.absoluteFill}>
          <MyLettersScreen
            onBack={navigateBack}
            onSelectRequest={handleSelectLetterRequest}
            onOpenLogin={() => {
              setPendingAuthAction(null);
              setLetterLoginModalVisible(true);
            }}
          />
        </View>
      )}

      {/* Overlay Layar Detail Tracking Pengajuan Surat (Screen 4D) */}
      {currentScreen === 'letter_request_detail' && selectedLetterRequest && (
        <View style={StyleSheet.absoluteFill}>
          <LetterRequestDetailScreen
            request={selectedLetterRequest}
            onBack={navigateBack}
          />
        </View>
      )}

      {/* Overlay Layar Informasi Akun */}
      {currentScreen === 'account_info' && (
        <View style={StyleSheet.absoluteFill}>
          <AccountInfoScreen onBack={navigateBack} />
        </View>
      )}

      {/* Overlay Layar Produk Saya */}
      {currentScreen === 'user_products' && (
        <View style={StyleSheet.absoluteFill}>
          <UserProductsScreen
            onBack={navigateBack}
            onSelectProduct={handleSelectProduct}
          />
        </View>
      )}

      {/* Overlay Layar Acara Saya */}
      {currentScreen === 'user_events' && (
        <View style={StyleSheet.absoluteFill}>
          <UserEventsScreen
            onBack={navigateBack}
            onSelectEvent={handleSelectEvent}
          />
        </View>
      )}

      {/* Overlay Layar Kotak Masuk */}
      {currentScreen === 'inbox' && (
        <View style={StyleSheet.absoluteFill}>
          <InboxScreen onBack={navigateBack} />
        </View>
      )}

      {/* Overlay Layar Bahasa */}
      {currentScreen === 'language' && (
        <View style={StyleSheet.absoluteFill}>
          <LanguageScreen onBack={navigateBack} />
        </View>
      )}

      {/* Overlay Layar Detail Produk */}
      {currentScreen === 'product_detail' && selectedProduct && (
        <View style={StyleSheet.absoluteFill}>
          <ProductDetailScreen
            product={selectedProduct}
            onBack={navigateBack}
          />
        </View>
      )}

      {/* Overlay Layar Detail Acara */}
      {currentScreen === 'event_detail' && selectedEvent && (
        <View style={StyleSheet.absoluteFill}>
          <EventDetailScreen
            event={selectedEvent}
            onBack={navigateBack}
          />
        </View>
      )}

      {/* ─── Modal Login Google untuk Fitur Surat ─── */}
      <LoginModal
        visible={letterLoginModalVisible}
        onClose={() => {
          setLetterLoginModalVisible(false);
          setPendingAuthAction(null);
        }}
        onGoogleSignIn={authActions.signInWithGoogle}
        authenticating={authState.authenticating}
        error={authState.error}
      />

      {/* ─── Modal Pembaruan Aplikasi Otomatis (Real Firestore Data) ─── */}
      {updateInfo && (
        <AppUpdateModal
          visible={showUpdateModal}
          onClose={() => setShowUpdateModal(false)}
          latestVersion={updateInfo.latestVersion}
          currentVersion={updateInfo.currentVersion}
          downloadUrl={updateInfo.downloadUrl}
          releaseNotes={updateInfo.releaseNotes}
          forceUpdate={updateInfo.forceUpdate}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

export default AppNavigator;
