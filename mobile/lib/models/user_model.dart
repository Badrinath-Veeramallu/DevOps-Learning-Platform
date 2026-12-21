import 'learning_points_model.dart';

/// Visibility preferences stored on the user document.
class UserPrivacyModel {
  final bool showLearningProgress;
  final bool showStreaksAndAchievements;
  final bool showArenaActivity;

  const UserPrivacyModel({
    this.showLearningProgress = true,
    this.showStreaksAndAchievements = true,
    this.showArenaActivity = true,
  });

  factory UserPrivacyModel.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const UserPrivacyModel();
    return UserPrivacyModel(
      showLearningProgress: json['showLearningProgress'] != false,
      showStreaksAndAchievements: json['showStreaksAndAchievements'] != false,
      showArenaActivity: json['showArenaActivity'] != false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'showLearningProgress': showLearningProgress,
      'showStreaksAndAchievements': showStreaksAndAchievements,
      'showArenaActivity': showArenaActivity,
    };
  }

  UserPrivacyModel copyWith({
    bool? showLearningProgress,
    bool? showStreaksAndAchievements,
    bool? showArenaActivity,
  }) {
    return UserPrivacyModel(
      showLearningProgress: showLearningProgress ?? this.showLearningProgress,
      showStreaksAndAchievements:
          showStreaksAndAchievements ?? this.showStreaksAndAchievements,
      showArenaActivity: showArenaActivity ?? this.showArenaActivity,
    );
  }
}

/// Summary Arena stats stored directly on the authenticated user payload.
class UserArenaSummary {
  final int totalXp;
  final int level;
  final String league;

  const UserArenaSummary({
    this.totalXp = 0,
    this.level = 1,
    this.league = 'Bronze',
  });

  factory UserArenaSummary.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const UserArenaSummary();
    return UserArenaSummary(
      totalXp: (json['totalXp'] as num?)?.toInt() ?? 0,
      level: (json['level'] as num?)?.toInt() ?? 1,
      league: (json['league'] ?? 'Bronze').toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {'totalXp': totalXp, 'level': level, 'league': league};
  }
}

/// User data model representing the authenticated profile from the backend.
///
/// Handles contract nuances between endpoints:
/// - In `POST /api/auth/login` and `POST /api/auth/verify-email`, the backend returns `{ id: "..." }`.
/// - In `GET /api/auth/me`, Mongoose serializes the document with `{ _id: "..." }`.
/// This model safely checks `json['id'] ?? json['_id']`.
class UserModel {
  final String id;
  final String name;
  final String email;
  final String? avatar;
  final String role;
  final String? username;
  final String? friendId;
  final String bio;
  final UserPrivacyModel privacy;
  final UserArenaSummary arena;
  final bool isEmailVerified;
  final String authProvider;
  final DateTime? createdAt;
  final LpWalletModel learningPoints;

  const UserModel({
    required this.id,
    required this.name,
    required this.email,
    this.avatar,
    this.role = 'user',
    this.username,
    this.friendId,
    this.bio = '',
    this.privacy = const UserPrivacyModel(),
    this.arena = const UserArenaSummary(),
    this.isEmailVerified = true,
    this.authProvider = 'local',
    this.createdAt,
    this.learningPoints = const LpWalletModel(),
  });

  bool get hasUsername => username != null && username!.trim().isNotEmpty;

  /// Factory constructor to deserialize JSON received from Express API.
  factory UserModel.fromJson(Map<String, dynamic> json) {
    final rawUsername = json['username']?.toString().trim();
    final rawFriendId = json['friendId']?.toString().trim();
    return UserModel(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      avatar: json['avatar'] as String?,
      role: (json['role'] ?? 'user').toString(),
      username: (rawUsername != null && rawUsername.isNotEmpty)
          ? rawUsername
          : null,
      friendId: (rawFriendId != null && rawFriendId.isNotEmpty)
          ? rawFriendId
          : null,
      bio: (json['bio'] ?? '').toString(),
      privacy: UserPrivacyModel.fromJson(
        json['privacy'] is Map
            ? Map<String, dynamic>.from(json['privacy'] as Map)
            : null,
      ),
      arena: UserArenaSummary.fromJson(
        json['arena'] is Map
            ? Map<String, dynamic>.from(json['arena'] as Map)
            : null,
      ),
      isEmailVerified: json['isEmailVerified'] == true,
      authProvider: (json['authProvider'] ?? 'local').toString(),
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
      learningPoints: json['learningPoints'] is Map
          ? LpWalletModel.fromJson(
              Map<String, dynamic>.from(json['learningPoints'] as Map),
            )
          : const LpWalletModel(),
    );
  }

  /// Serialize to JSON if needed for testing or local caching.
  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'email': email,
      if (avatar != null) 'avatar': avatar,
      'role': role,
      if (username != null) 'username': username,
      if (friendId != null) 'friendId': friendId,
      if (bio.isNotEmpty) 'bio': bio,
      'privacy': privacy.toJson(),
      'arena': arena.toJson(),
      'isEmailVerified': isEmailVerified,
      'authProvider': authProvider,
      if (createdAt != null) 'createdAt': createdAt!.toIso8601String(),
      'learningPoints': learningPoints.toJson(),
    };
  }

  /// Immutability helper to create a modified copy of this user.
  UserModel copyWith({
    String? id,
    String? name,
    String? email,
    String? avatar,
    String? role,
    String? username,
    String? friendId,
    String? bio,
    UserPrivacyModel? privacy,
    UserArenaSummary? arena,
    bool? isEmailVerified,
    String? authProvider,
    DateTime? createdAt,
    LpWalletModel? learningPoints,
  }) {
    return UserModel(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      avatar: avatar ?? this.avatar,
      role: role ?? this.role,
      username: username ?? this.username,
      friendId: friendId ?? this.friendId,
      bio: bio ?? this.bio,
      privacy: privacy ?? this.privacy,
      arena: arena ?? this.arena,
      isEmailVerified: isEmailVerified ?? this.isEmailVerified,
      authProvider: authProvider ?? this.authProvider,
      createdAt: createdAt ?? this.createdAt,
      learningPoints: learningPoints ?? this.learningPoints,
    );
  }
}
