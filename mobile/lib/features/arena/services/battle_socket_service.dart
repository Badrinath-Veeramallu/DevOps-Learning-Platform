import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

import '../../../core/config/app_config.dart';
import '../../../core/storage/secure_storage_service.dart';

/// Singleton Socket.IO client for real-time DevOps Arena invitations & 1v1 battles.
///
/// Connects to the backend origin derived from [AppConfig.defaultBaseUrl]
/// with `{ auth: { token } }`, matching Web's `web/src/services/socket.js`.
class BattleSocketService {
  BattleSocketService._internal();
  static final BattleSocketService _instance = BattleSocketService._internal();
  factory BattleSocketService() => _instance;

  io.Socket? _socket;
  String? _activeBattleId;
  String? _connectedToken;
  bool _connecting = false;

  final _invitationController =
      StreamController<Map<String, dynamic>>.broadcast();
  final _invitationDeclinedController =
      StreamController<Map<String, dynamic>>.broadcast();
  final _invitationAcceptedController =
      StreamController<Map<String, dynamic>>.broadcast();
  final _liveProgressController =
      StreamController<Map<String, dynamic>>.broadcast();
  final _battleFinalizedController =
      StreamController<Map<String, dynamic>>.broadcast();
  final _battleResultController =
      StreamController<Map<String, dynamic>>.broadcast();
  final _battleReconnectedController =
      StreamController<Map<String, dynamic>>.broadcast();
  final _connectionController = StreamController<bool>.broadcast();

  Stream<Map<String, dynamic>> get onInvitation => _invitationController.stream;
  Stream<Map<String, dynamic>> get onInvitationDeclined =>
      _invitationDeclinedController.stream;
  Stream<Map<String, dynamic>> get onInvitationAccepted =>
      _invitationAcceptedController.stream;
  Stream<Map<String, dynamic>> get onLiveProgress =>
      _liveProgressController.stream;
  Stream<Map<String, dynamic>> get onBattleFinalized =>
      _battleFinalizedController.stream;
  Stream<Map<String, dynamic>> get onBattleResult =>
      _battleResultController.stream;
  Stream<Map<String, dynamic>> get onBattleReconnected =>
      _battleReconnectedController.stream;
  Stream<bool> get onConnectionChanged => _connectionController.stream;

  bool get isConnected => _socket?.connected == true;

  static String resolveSocketOrigin([String? apiBaseUrl]) {
    final base = (apiBaseUrl ?? AppConfig.defaultBaseUrl).trim();
    if (base.isEmpty) return '';
    return base.replaceFirst(RegExp(r'/api/?$'), '');
  }

  Map<String, dynamic> _asMap(dynamic data) {
    if (data is Map) {
      return Map<String, dynamic>.from(data);
    }
    return const {};
  }

  Future<void> ensureConnected({
    ISecureStorageService? storageService,
    String? explicitToken,
  }) async {
    if (_connecting) return;
    _connecting = true;
    try {
      final token =
          explicitToken ??
          await (storageService ?? SecureStorageService()).getToken();
      if (token == null || token.trim().isEmpty) return;

      final origin = resolveSocketOrigin();
      if (origin.isEmpty) return;

      if (_socket != null) {
        if (_connectedToken != token) {
          disconnect();
        } else {
          if (!_socket!.connected) {
            _socket!.auth = {'token': token};
            _socket!.connect();
          }
          return;
        }
      }

      _connectedToken = token;
      final socket = io.io(
        origin,
        io.OptionBuilder()
            .setTransports(['websocket', 'polling'])
            .setAuth({'token': token})
            .enableReconnection()
            .setReconnectionAttempts(10)
            .setReconnectionDelay(1000)
            .disableAutoConnect()
            .build(),
      );

      socket.onConnect((_) {
        debugPrint('[BattleSocket] Connected to $origin');
        _connectionController.add(true);
        if (_activeBattleId != null && _activeBattleId!.isNotEmpty) {
          socket.emit('battle:join', {'battleId': _activeBattleId});
        }
      });

      socket.onDisconnect((reason) {
        debugPrint('[BattleSocket] Disconnected: $reason');
        _connectionController.add(false);
      });

      socket.onConnectError((err) {
        debugPrint('[BattleSocket] Connect error: $err');
      });

      socket.on('battle:invitation', (data) {
        _invitationController.add(_asMap(data));
      });
      socket.on('battle:invitation-declined', (data) {
        _invitationDeclinedController.add(_asMap(data));
      });
      socket.on('battle:invitation-accepted', (data) {
        _invitationAcceptedController.add(_asMap(data));
      });
      socket.on('battle:answer-submitted', (data) {
        _liveProgressController.add(_asMap(data));
      });
      socket.on('battle:terminal-progress', (data) {
        _liveProgressController.add(_asMap(data));
      });
      socket.on('battle:incident-progress', (data) {
        _liveProgressController.add(_asMap(data));
      });
      socket.on('battle:player-completed', (data) {
        _liveProgressController.add(_asMap(data));
      });
      socket.on('battle:timer-expired', (data) {
        _battleFinalizedController.add(_asMap(data));
      });
      socket.on('battle:completed', (data) {
        _battleFinalizedController.add(_asMap(data));
      });
      socket.on('battle:result', (data) {
        _battleResultController.add(_asMap(data));
      });
      socket.on('battle:reconnected', (data) {
        _battleReconnectedController.add(_asMap(data));
      });

      _socket = socket;
      socket.connect();
    } finally {
      _connecting = false;
    }
  }

  void joinBattleRoom(String battleId) {
    _activeBattleId = battleId;
    if (_socket != null && _socket!.connected && battleId.isNotEmpty) {
      _socket!.emit('battle:join', {'battleId': battleId});
    }
  }

  void leaveBattleRoom(String battleId) {
    if (_activeBattleId == battleId) {
      _activeBattleId = null;
    }
    if (_socket != null && _socket!.connected && battleId.isNotEmpty) {
      _socket!.emit('battle:leave', {'battleId': battleId});
    }
  }

  void disconnect() {
    _activeBattleId = null;
    _connectedToken = null;
    if (_socket != null) {
      _socket!.clearListeners();
      _socket!.disconnect();
      _socket!.dispose();
      _socket = null;
    }
    _connectionController.add(false);
  }
}
