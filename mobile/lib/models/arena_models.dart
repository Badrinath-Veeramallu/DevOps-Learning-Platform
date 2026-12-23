// Data models for Friends, DevOps Arena, Quick Battle, Terminal Battle, and Incident Response Battle.

import 'learning_points_model.dart';

class PaginationInfo {
  final int page;
  final int limit;
  final int total;
  final int totalPages;

  const PaginationInfo({
    this.page = 1,
    this.limit = 12,
    this.total = 0,
    this.totalPages = 0,
  });

  factory PaginationInfo.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const PaginationInfo();
    return PaginationInfo(
      page: (json['page'] as num?)?.toInt() ?? 1,
      limit: (json['limit'] as num?)?.toInt() ?? 12,
      total: (json['total'] as num?)?.toInt() ?? 0,
      totalPages: (json['totalPages'] as num?)?.toInt() ?? 0,
    );
  }
}

class FriendUserSummary {
  final String id;
  final String name;
  final String? username;
  final String? friendId;
  final String avatar;
  final String bio;
  final String relationshipStatus;
  final String? friendshipId;
  final DateTime? friendsSince;

  const FriendUserSummary({
    required this.id,
    required this.name,
    this.username,
    this.friendId,
    this.avatar = '',
    this.bio = '',
    this.relationshipStatus = 'none',
    this.friendshipId,
    this.friendsSince,
  });

  factory FriendUserSummary.fromJson(Map<String, dynamic> json) {
    return FriendUserSummary(
      id: (json['id'] ?? json['userId'] ?? json['_id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      username: json['username']?.toString(),
      friendId: json['friendId']?.toString(),
      avatar: (json['avatar'] ?? '').toString(),
      bio: (json['bio'] ?? '').toString(),
      relationshipStatus: (json['relationshipStatus'] ?? 'none').toString(),
      friendshipId: json['friendshipId']?.toString(),
      friendsSince: json['friendsSince'] != null
          ? DateTime.tryParse(json['friendsSince'].toString())
          : null,
    );
  }
}

class FriendRequestItem {
  final String friendshipId;
  final String direction;
  final DateTime? createdAt;
  final FriendUserSummary user;

  const FriendRequestItem({
    required this.friendshipId,
    required this.direction,
    this.createdAt,
    required this.user,
  });

  factory FriendRequestItem.fromJson(
    Map<String, dynamic> json, {
    required bool isReceived,
  }) {
    final userRaw = isReceived
        ? (json['from'] ?? json['fromUser'] ?? json['user'])
        : (json['to'] ?? json['toUser'] ?? json['user']);
    final userMap = userRaw is Map
        ? Map<String, dynamic>.from(userRaw)
        : <String, dynamic>{};
    return FriendRequestItem(
      friendshipId: (json['friendshipId'] ?? json['_id'] ?? json['id'] ?? '')
          .toString(),
      direction: (json['direction'] ?? (isReceived ? 'received' : 'sent'))
          .toString(),
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
      user: FriendUserSummary.fromJson(userMap),
    );
  }
}

class BlockedUserItem {
  final String blockId;
  final DateTime? blockedAt;
  final FriendUserSummary user;

  const BlockedUserItem({
    required this.blockId,
    this.blockedAt,
    required this.user,
  });

  factory BlockedUserItem.fromJson(Map<String, dynamic> json) {
    final userMap = json['user'] is Map
        ? Map<String, dynamic>.from(json['user'] as Map)
        : json;
    return BlockedUserItem(
      blockId: (json['blockId'] ?? json['_id'] ?? json['id'] ?? '').toString(),
      blockedAt: json['blockedAt'] != null
          ? DateTime.tryParse(json['blockedAt'].toString())
          : null,
      user: FriendUserSummary.fromJson(userMap),
    );
  }
}

class FriendProfilePathwayStat {
  final String pathwayId;
  final int completed;
  final int total;
  final int percent;

  const FriendProfilePathwayStat({
    required this.pathwayId,
    required this.completed,
    required this.total,
    required this.percent,
  });

  factory FriendProfilePathwayStat.fromJson(Map<String, dynamic> json) {
    return FriendProfilePathwayStat(
      pathwayId: (json['pathwayId'] ?? '').toString(),
      completed:
          (json['completedCount'] ?? json['completed'] as num?)?.toInt() ?? 0,
      total: (json['totalModules'] ?? json['total'] as num?)?.toInt() ?? 0,
      percent: (json['percentage'] ?? json['percent'] as num?)?.toInt() ?? 0,
    );
  }
}

class FriendPublicProfile {
  final String id;
  final String name;
  final String? username;
  final String? friendId;
  final String avatar;
  final String bio;
  final String relationshipStatus;
  final String? friendshipId;
  final bool isBlockedByMe;
  final int mutualFriendsCount;
  final DateTime? memberSince;
  final bool? canViewLearningProgress;
  final bool? canViewStreaks;
  final int? overallProgressPercent;
  final int? totalModulesCompleted;
  final int? totalModules;
  final List<FriendProfilePathwayStat> pathways;
  final int? currentStreak;
  final int? longestStreak;
  final int totalEarned;
  final LpWalletModel? wallet;
  final List<ArenaAchievementItem> achievements;
  final int? learningPointsEarned;
  final int? totalXp;
  final int? level;
  final String? league;

  const FriendPublicProfile({
    required this.id,
    required this.name,
    this.username,
    this.friendId,
    this.avatar = '',
    this.bio = '',
    this.relationshipStatus = 'none',
    this.friendshipId,
    this.isBlockedByMe = false,
    this.mutualFriendsCount = 0,
    this.memberSince,
    this.canViewLearningProgress,
    this.canViewStreaks,
    this.overallProgressPercent,
    this.totalModulesCompleted,
    this.totalModules,
    this.pathways = const [],
    this.currentStreak,
    this.longestStreak,
    this.totalEarned = 0,
    this.wallet,
    this.achievements = const [],
    this.learningPointsEarned,
    this.totalXp,
    this.level,
    this.league,
  });

  factory FriendPublicProfile.fromJson(Map<String, dynamic> json) {
    final profile = json['profile'] is Map
        ? Map<String, dynamic>.from(json['profile'] as Map)
        : json;

    final rawLp = profile['learningProgress'] ?? json['learningProgress'];
    final Map<String, dynamic>? lpMap = rawLp is Map
        ? Map<String, dynamic>.from(rawLp)
        : null;
    final List<dynamic>? rawPathwaysList = rawLp is List
        ? rawLp
        : (lpMap?['pathways'] is List ? lpMap!['pathways'] as List : null);
    final pathways = (rawPathwaysList ?? const [])
        .whereType<Map>()
        .map(
          (e) =>
              FriendProfilePathwayStat.fromJson(Map<String, dynamic>.from(e)),
        )
        .toList();

    final int sumCompleted = pathways.fold(0, (s, p) => s + p.completed);
    final int sumTotal = pathways.fold(0, (s, p) => s + p.total);
    final int? computedPercent = sumTotal > 0
        ? ((sumCompleted / sumTotal) * 100).round()
        : null;

    final privacyMap = profile['privacy'] is Map
        ? Map<String, dynamic>.from(profile['privacy'] as Map)
        : null;
    final statsMap = (profile['stats'] ?? json['stats']) is Map
        ? Map<String, dynamic>.from((profile['stats'] ?? json['stats']) as Map)
        : null;
    final streakMap = (profile['streak'] ?? json['streaks'] ?? statsMap) is Map
        ? Map<String, dynamic>.from(
            (profile['streak'] ?? json['streaks'] ?? statsMap) as Map,
          )
        : null;

    final bool? canViewLp = privacyMap != null
        ? privacyMap['showLearningProgress'] != false
        : (lpMap != null
              ? lpMap['visible'] != false
              : (rawLp != null ? true : null));
    final bool? canViewSt = privacyMap != null
        ? privacyMap['showStreaksAndAchievements'] != false
        : (streakMap != null ? streakMap['visible'] != false : null);

    final rawWallet = profile['wallet'];
    final LpWalletModel? wallet = rawWallet is Map
        ? LpWalletModel.fromJson(Map<String, dynamic>.from(rawWallet))
        : null;

    final rawAchievements = profile['achievements'];
    final achievements = rawAchievements is List
        ? rawAchievements
              .whereType<Map>()
              .map(
                (e) =>
                    ArenaAchievementItem.fromJson(Map<String, dynamic>.from(e)),
              )
              .toList()
        : const <ArenaAchievementItem>[];

    final int? lpEarnedFromStats = (statsMap?['learningPointsEarned'] as num?)
        ?.toInt();
    final int totalEarned =
        (profile['totalEarned'] as num?)?.toInt() ??
        wallet?.totalEarned ??
        lpEarnedFromStats ??
        0;

    return FriendPublicProfile(
      id: (profile['id'] ?? profile['_id'] ?? '').toString(),
      name: (profile['name'] ?? '').toString(),
      username: profile['username']?.toString(),
      friendId: profile['friendId']?.toString(),
      avatar: (profile['avatar'] ?? '').toString(),
      bio: (profile['bio'] ?? '').toString(),
      relationshipStatus:
          (profile['relationshipStatus'] ??
                  json['relationshipStatus'] ??
                  'none')
              .toString(),
      friendshipId: (profile['friendshipId'] ?? json['friendshipId'])
          ?.toString(),
      isBlockedByMe: profile['isBlockedByMe'] == true,
      mutualFriendsCount: (profile['mutualFriendsCount'] as num?)?.toInt() ?? 0,
      memberSince:
          (profile['joinedAt'] ??
                  profile['memberSince'] ??
                  profile['createdAt']) !=
              null
          ? DateTime.tryParse(
              (profile['joinedAt'] ??
                      profile['memberSince'] ??
                      profile['createdAt'])
                  .toString(),
            )
          : null,
      canViewLearningProgress: canViewLp,
      canViewStreaks: canViewSt,
      overallProgressPercent:
          (lpMap?['overallPercent'] as num?)?.toInt() ?? computedPercent,
      totalModulesCompleted:
          (lpMap?['totalCompleted'] as num?)?.toInt() ??
          (rawPathwaysList != null ? sumCompleted : null),
      totalModules:
          (lpMap?['totalModules'] as num?)?.toInt() ??
          (rawPathwaysList != null ? sumTotal : null),
      pathways: pathways,
      currentStreak: (streakMap?['currentStreak'] as num?)?.toInt(),
      longestStreak: (streakMap?['longestStreak'] as num?)?.toInt(),
      totalEarned: totalEarned,
      wallet: wallet,
      achievements: achievements,
      learningPointsEarned: lpEarnedFromStats,
      totalXp:
          (profile['totalXp'] as num?)?.toInt() ??
          (profile['arena'] is Map
              ? (profile['arena']['totalXp'] as num?)?.toInt()
              : (statsMap?['xp'] as num?)?.toInt()),
      level:
          (profile['level'] as num?)?.toInt() ??
          (profile['arena'] is Map
              ? (profile['arena']['level'] as num?)?.toInt()
              : null),
      league:
          profile['league']?.toString() ??
          (profile['arena'] is Map
              ? profile['arena']['league']?.toString()
              : null),
    );
  }
}

class ArenaPlayerCard {
  final String userId;
  final String name;
  final String? username;
  final String? friendId;
  final String avatar;
  final LpWalletModel wallet;
  final int balance;
  final int totalEarned;
  final int totalSpent;
  final int totalXp;
  final int level;
  final String league;
  final int currentLevelMinXp;
  final int? nextLevelXp;
  final int xpIntoLevel;
  final int xpRequiredForLevel;
  final int xpRemainingForNextLevel;
  final int progressPercent;
  final int currentStreak;
  final int longestStreak;
  final int achievementCount;
  final int friendsCount;
  final int? friendsRank;

  const ArenaPlayerCard({
    required this.userId,
    required this.name,
    this.username,
    this.friendId,
    this.avatar = '',
    this.wallet = const LpWalletModel(),
    this.balance = 0,
    this.totalEarned = 0,
    this.totalSpent = 0,
    this.totalXp = 0,
    this.level = 1,
    this.league = 'Bronze',
    this.currentLevelMinXp = 0,
    this.nextLevelXp,
    this.xpIntoLevel = 0,
    this.xpRequiredForLevel = 100,
    this.xpRemainingForNextLevel = 100,
    this.progressPercent = 0,
    this.currentStreak = 0,
    this.longestStreak = 0,
    this.achievementCount = 0,
    this.friendsCount = 0,
    this.friendsRank,
  });

  factory ArenaPlayerCard.fromJson(Map<String, dynamic> json) {
    final walletRaw = json['wallet'] is Map
        ? LpWalletModel.fromJson(
            Map<String, dynamic>.from(json['wallet'] as Map),
          )
        : null;
    final balance =
        (json['balance'] as num?)?.toInt() ?? walletRaw?.balance ?? 0;
    final totalEarned =
        (json['totalEarned'] as num?)?.toInt() ?? walletRaw?.totalEarned ?? 0;
    final totalSpent =
        (json['totalSpent'] as num?)?.toInt() ?? walletRaw?.totalSpent ?? 0;

    return ArenaPlayerCard(
      userId: (json['userId'] ?? json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      username: json['username']?.toString(),
      friendId: json['friendId']?.toString(),
      avatar: (json['avatar'] ?? '').toString(),
      wallet:
          walletRaw ??
          LpWalletModel(
            balance: balance,
            totalEarned: totalEarned,
            totalSpent: totalSpent,
          ),
      balance: balance,
      totalEarned: totalEarned,
      totalSpent: totalSpent,
      totalXp: (json['totalXp'] as num?)?.toInt() ?? totalEarned,
      level: (json['level'] as num?)?.toInt() ?? 1,
      league: (json['league'] ?? 'Bronze').toString(),
      currentLevelMinXp: (json['currentLevelMinXp'] as num?)?.toInt() ?? 0,
      nextLevelXp: (json['nextLevelXp'] as num?)?.toInt(),
      xpIntoLevel: (json['xpIntoLevel'] as num?)?.toInt() ?? 0,
      xpRequiredForLevel: (json['xpRequiredForLevel'] as num?)?.toInt() ?? 100,
      xpRemainingForNextLevel:
          (json['xpRemainingForNextLevel'] as num?)?.toInt() ?? 0,
      progressPercent: (json['progressPercent'] as num?)?.toInt() ?? 0,
      currentStreak: (json['currentStreak'] as num?)?.toInt() ?? 0,
      longestStreak: (json['longestStreak'] as num?)?.toInt() ?? 0,
      achievementCount: (json['achievementCount'] as num?)?.toInt() ?? 0,
      friendsCount: (json['friendsCount'] as num?)?.toInt() ?? 0,
      friendsRank: (json['friendsRank'] as num?)?.toInt(),
    );
  }
}

class ArenaLeaderboardEntry {
  final int rank;
  final String userId;
  final String name;
  final String? username;
  final String? friendId;
  final String avatar;
  final int learningPoints;
  final int totalEarned;
  final int xp;
  final int totalXp;
  final int level;
  final String league;
  final bool isCurrentUser;

  const ArenaLeaderboardEntry({
    required this.rank,
    required this.userId,
    required this.name,
    this.username,
    this.friendId,
    this.avatar = '',
    this.learningPoints = 0,
    this.totalEarned = 0,
    this.xp = 0,
    this.totalXp = 0,
    this.level = 1,
    this.league = 'Bronze',
    this.isCurrentUser = false,
  });

  factory ArenaLeaderboardEntry.fromJson(Map<String, dynamic> json) {
    final lp =
        (json['learningPoints'] as num?)?.toInt() ??
        (json['xp'] as num?)?.toInt() ??
        (json['totalEarned'] as num?)?.toInt() ??
        0;
    final earned =
        (json['totalEarned'] as num?)?.toInt() ??
        (json['totalXp'] as num?)?.toInt() ??
        lp;
    return ArenaLeaderboardEntry(
      rank: (json['rank'] as num?)?.toInt() ?? 0,
      userId: (json['userId'] ?? json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      username: json['username']?.toString(),
      friendId: json['friendId']?.toString(),
      avatar: (json['avatar'] ?? '').toString(),
      learningPoints: lp,
      totalEarned: earned,
      xp: (json['xp'] as num?)?.toInt() ?? lp,
      totalXp: (json['totalXp'] as num?)?.toInt() ?? earned,
      level: (json['level'] as num?)?.toInt() ?? 1,
      league: (json['league'] ?? 'Bronze').toString(),
      isCurrentUser: json['isCurrentUser'] == true,
    );
  }
}

class ArenaAchievementItem {
  final String key;
  final String title;
  final String description;
  final String icon;
  final String category;
  final int xpBonus;
  final bool earned;
  final DateTime? earnedAt;

  const ArenaAchievementItem({
    required this.key,
    required this.title,
    required this.description,
    this.icon = '',
    this.category = 'general',
    this.xpBonus = 0,
    this.earned = false,
    this.earnedAt,
  });

  factory ArenaAchievementItem.fromJson(Map<String, dynamic> json) {
    return ArenaAchievementItem(
      key: (json['code'] ?? json['key'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
      icon: (json['icon'] ?? '').toString(),
      category: (json['category'] ?? 'general').toString(),
      xpBonus: (json['xpBonus'] as num?)?.toInt() ?? 0,
      earned: (json['unlocked'] ?? json['earned']) == true,
      earnedAt: (json['unlockedAt'] ?? json['earnedAt']) != null
          ? DateTime.tryParse(
              (json['unlockedAt'] ?? json['earnedAt']).toString(),
            )
          : null,
    );
  }
}

class ArenaActivityFeedItem {
  final String id;
  final String activityType;
  final String pathwayId;
  final String referenceId;
  final Map<String, dynamic> metadata;
  final FriendUserSummary? user;
  final DateTime? createdAt;

  const ArenaActivityFeedItem({
    required this.id,
    required this.activityType,
    this.pathwayId = '',
    this.referenceId = '',
    this.metadata = const {},
    this.user,
    this.createdAt,
  });

  factory ArenaActivityFeedItem.fromJson(Map<String, dynamic> json) {
    final rawActor = json['actor'] ?? json['user'];
    return ArenaActivityFeedItem(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      activityType: (json['activityType'] ?? '').toString(),
      pathwayId: (json['pathwayId'] ?? '').toString(),
      referenceId: (json['referenceId'] ?? '').toString(),
      metadata: json['metadata'] is Map
          ? Map<String, dynamic>.from(json['metadata'] as Map)
          : const {},
      user: rawActor is Map
          ? FriendUserSummary.fromJson(Map<String, dynamic>.from(rawActor))
          : null,
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }

  int get lpEarned => (metadata['lpEarned'] as num?)?.toInt() ?? 0;

  String describeAction() {
    switch (activityType) {
      case 'module_completed':
        final mod = metadata['moduleId'] ?? referenceId;
        return 'completed module $mod${pathwayId.isNotEmpty ? ' (${pathwayId.toUpperCase()})' : ''}';
      case 'assignment_completed':
        final assign = metadata['assignmentId'] ?? referenceId;
        return 'completed practical assignment $assign';
      case 'pathway_completed':
        final p = (metadata['pathwayId'] ?? pathwayId).toString().toUpperCase();
        return 'conquered the entire $p pathway';
      case 'quiz_passed':
        final p = (metadata['pathwayId'] ?? pathwayId).toString().toUpperCase();
        return 'passed the $p final assessment';
      case 'achievement_earned':
        final title = metadata['title'] ?? referenceId;
        return 'unlocked achievement "$title"';
      case 'streak_milestone':
        return 'hit a ${metadata['days'] ?? ''}-day learning streak';
      case 'battle_completed':
        final modeLabel = metadata['battleMode'] == 'incident_response'
            ? 'Incident Response Battle'
            : metadata['battleMode'] == 'terminal_battle'
            ? 'Terminal Battle'
            : 'Quick Battle';
        if (metadata['result'] == 'win') return 'won a 1v1 $modeLabel';
        if (metadata['result'] == 'draw') return 'drew a 1v1 $modeLabel';
        return 'completed a 1v1 $modeLabel';
      default:
        return 'earned learning progress';
    }
  }
}

class XpTransactionItem {
  final String id;
  final int xp;
  final String sourceType;
  final String referenceId;
  final String pathwayId;
  final DateTime? createdAt;

  const XpTransactionItem({
    required this.id,
    required this.xp,
    required this.sourceType,
    this.referenceId = '',
    this.pathwayId = '',
    this.createdAt,
  });

  factory XpTransactionItem.fromJson(Map<String, dynamic> json) {
    return XpTransactionItem(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      xp: (json['amount'] ?? json['xp'] as num?)?.toInt() ?? 0,
      sourceType: (json['source'] ?? json['sourceType'] ?? '').toString(),
      referenceId: (json['sourceReference'] ?? json['referenceId'] ?? '')
          .toString(),
      pathwayId: (json['pathwayId'] ?? '').toString(),
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }

  String get sourceLabel {
    switch (sourceType) {
      case 'lesson_completion':
        return 'Lesson Completed';
      case 'module_completion':
        return 'Module Completed';
      case 'assignment_completion':
        return 'Assignment Completed';
      case 'quiz_passed':
        return 'Module Assessment Passed';
      case 'pathway_completion':
        return 'Full Pathway Completed';
      case 'achievement_bonus':
        return 'Achievement Bonus';
      case 'quick_battle_participation':
        return 'Quick Battle Played';
      case 'quick_battle_win':
        return 'Quick Battle Victory';
      case 'terminal_battle_participation':
        return 'Terminal Battle Played';
      case 'terminal_battle_win':
        return 'Terminal Battle Victory';
      case 'incident_response_win':
        return 'Incident Response Victory';
      default:
        return sourceType;
    }
  }
}

class BattleRatingStats {
  final int rating;
  final int wins;
  final int losses;
  final int draws;
  final int matchesPlayed;

  const BattleRatingStats({
    this.rating = 1000,
    this.wins = 0,
    this.losses = 0,
    this.draws = 0,
    this.matchesPlayed = 0,
  });

  factory BattleRatingStats.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const BattleRatingStats();
    return BattleRatingStats(
      rating:
          (json['rating'] as num?)?.toInt() ??
          (json['currentRating'] as num?)?.toInt() ??
          1000,
      wins: (json['wins'] as num?)?.toInt() ?? 0,
      losses: (json['losses'] as num?)?.toInt() ?? 0,
      draws: (json['draws'] as num?)?.toInt() ?? 0,
      matchesPlayed: (json['matchesPlayed'] as num?)?.toInt() ?? 0,
    );
  }
}

class BattleOpponentSummary {
  final String userId;
  final String name;
  final String? username;
  final String? friendId;
  final String avatar;
  final int totalEarned;
  final int level;
  final String league;
  final int rating;
  final int wins;
  final int losses;
  final bool hasPendingInviteFromMe;
  final String? pendingBattleId;
  final bool inActiveBattle;
  final bool isOnline;

  const BattleOpponentSummary({
    required this.userId,
    required this.name,
    this.username,
    this.friendId,
    this.avatar = '',
    this.totalEarned = 0,
    this.level = 1,
    this.league = 'Bronze',
    this.rating = 1000,
    this.wins = 0,
    this.losses = 0,
    this.hasPendingInviteFromMe = false,
    this.pendingBattleId,
    this.inActiveBattle = false,
    this.isOnline = false,
  });

  factory BattleOpponentSummary.fromJson(Map<String, dynamic> json) {
    return BattleOpponentSummary(
      userId: (json['userId'] ?? json['id'] ?? '').toString(),
      name: (json['name'] ?? '').toString(),
      username: json['username']?.toString(),
      friendId: json['friendId']?.toString(),
      avatar: (json['avatar'] ?? '').toString(),
      totalEarned: (json['totalEarned'] as num?)?.toInt() ?? 0,
      level: (json['level'] as num?)?.toInt() ?? 1,
      league: (json['league'] ?? 'Bronze').toString(),
      rating: (json['rating'] as num?)?.toInt() ?? 1000,
      wins: (json['wins'] as num?)?.toInt() ?? 0,
      losses: (json['losses'] as num?)?.toInt() ?? 0,
      hasPendingInviteFromMe: json['hasPendingInviteFromMe'] == true,
      pendingBattleId: json['pendingBattleId']?.toString(),
      inActiveBattle: json['inActiveBattle'] == true,
      isOnline: json['isOnline'] == true,
    );
  }
}

class BattlePlayerInfo {
  final String id;
  final String name;
  final String? username;
  final String? friendId;
  final String avatar;
  final int totalEarned;
  final int level;
  final String league;
  final int rating;

  const BattlePlayerInfo({
    required this.id,
    required this.name,
    this.username,
    this.friendId,
    this.avatar = '',
    this.totalEarned = 0,
    this.level = 1,
    this.league = 'Bronze',
    this.rating = 1000,
  });

  factory BattlePlayerInfo.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const BattlePlayerInfo(id: '', name: 'Player');
    return BattlePlayerInfo(
      id: (json['id'] ?? json['userId'] ?? json['_id'] ?? '').toString(),
      name: (json['name'] ?? 'Player').toString(),
      username: json['username']?.toString(),
      friendId: json['friendId']?.toString(),
      avatar: (json['avatar'] ?? '').toString(),
      totalEarned: (json['totalEarned'] as num?)?.toInt() ?? 0,
      level: (json['level'] as num?)?.toInt() ?? 1,
      league: (json['league'] ?? 'Bronze').toString(),
      rating: (json['rating'] as num?)?.toInt() ?? 1000,
    );
  }
}

class BattleInvitationModel {
  final String id;
  final String battleMode;
  final String invitationStatus;
  final String battleStatus;
  final String? role;
  final BattlePlayerInfo challenger;
  final BattlePlayerInfo opponent;
  final DateTime? expiresAt;
  final DateTime? createdAt;

  const BattleInvitationModel({
    required this.id,
    required this.battleMode,
    required this.invitationStatus,
    required this.battleStatus,
    this.role,
    required this.challenger,
    required this.opponent,
    this.expiresAt,
    this.createdAt,
  });

  factory BattleInvitationModel.fromJson(Map<String, dynamic> json) {
    return BattleInvitationModel(
      id: (json['id'] ?? json['_id'] ?? json['battleId'] ?? '').toString(),
      battleMode: (json['battleMode'] ?? 'quick_battle').toString(),
      invitationStatus: (json['invitationStatus'] ?? 'pending').toString(),
      battleStatus: (json['battleStatus'] ?? 'waiting').toString(),
      role: json['role']?.toString(),
      challenger: BattlePlayerInfo.fromJson(
        json['challenger'] is Map
            ? Map<String, dynamic>.from(json['challenger'] as Map)
            : null,
      ),
      opponent: BattlePlayerInfo.fromJson(
        json['opponent'] is Map
            ? Map<String, dynamic>.from(json['opponent'] as Map)
            : null,
      ),
      expiresAt: json['expiresAt'] != null
          ? DateTime.tryParse(json['expiresAt'].toString())
          : null,
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }
}

class BattleParticipantState {
  final int score;
  final int correctCount;
  final int incorrectCount;
  final int unansweredCount;
  final int answeredCount;
  final int timeTakenMs;
  final int commandsExecuted;
  final int actionsCount;
  final bool recovered;
  final String statusText;
  final int passedRulesCount;
  final int totalRulesCount;
  final int completionPct;
  final DateTime? completedAt;
  final int lpAwarded;
  final int ratingBefore;
  final int ratingAfter;
  final int ratingDelta;

  const BattleParticipantState({
    this.score = 0,
    this.correctCount = 0,
    this.incorrectCount = 0,
    this.unansweredCount = 0,
    this.answeredCount = 0,
    this.timeTakenMs = 0,
    this.commandsExecuted = 0,
    this.actionsCount = 0,
    this.recovered = false,
    this.statusText = 'Investigating',
    this.passedRulesCount = 0,
    this.totalRulesCount = 0,
    this.completionPct = 0,
    this.completedAt,
    this.lpAwarded = 0,
    int? xpAwarded,
    this.ratingBefore = 1000,
    this.ratingAfter = 1000,
    this.ratingDelta = 0,
  }) : _legacyXp = xpAwarded;

  final int? _legacyXp;
  int get xpAwarded => _legacyXp ?? lpAwarded;

  factory BattleParticipantState.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const BattleParticipantState();
    final lp =
        (json['lpAwarded'] as num?)?.toInt() ??
        (json['xpAwarded'] as num?)?.toInt() ??
        0;
    return BattleParticipantState(
      score: (json['score'] as num?)?.toInt() ?? 0,
      correctCount: (json['correctCount'] as num?)?.toInt() ?? 0,
      incorrectCount: (json['incorrectCount'] as num?)?.toInt() ?? 0,
      unansweredCount: (json['unansweredCount'] as num?)?.toInt() ?? 0,
      answeredCount: (json['answeredCount'] as num?)?.toInt() ?? 0,
      timeTakenMs: (json['timeTakenMs'] as num?)?.toInt() ?? 0,
      commandsExecuted: (json['commandsExecuted'] as num?)?.toInt() ?? 0,
      actionsCount: (json['actionsCount'] as num?)?.toInt() ?? 0,
      recovered: json['recovered'] == true,
      statusText: (json['statusText'] ?? 'Investigating').toString(),
      passedRulesCount: (json['passedRulesCount'] as num?)?.toInt() ?? 0,
      totalRulesCount: (json['totalRulesCount'] as num?)?.toInt() ?? 0,
      completionPct: (json['completionPct'] as num?)?.toInt() ?? 0,
      completedAt: json['completedAt'] != null
          ? DateTime.tryParse(json['completedAt'].toString())
          : null,
      lpAwarded: lp,
      ratingBefore: (json['ratingBefore'] as num?)?.toInt() ?? 1000,
      ratingAfter: (json['ratingAfter'] as num?)?.toInt() ?? 1000,
      ratingDelta: (json['ratingDelta'] as num?)?.toInt() ?? 0,
    );
  }
}

class BattleQuestionModel {
  final String questionId;
  final int questionNumber;
  final String moduleId;
  final String difficulty;
  final String question;
  final List<String> options;
  final bool mySubmitted;
  final int? mySelectedOption;
  final int? correctOption;
  final bool? myIsCorrect;
  final int? opponentSelectedOption;
  final String explanation;

  const BattleQuestionModel({
    required this.questionId,
    required this.questionNumber,
    this.moduleId = '',
    this.difficulty = 'medium',
    required this.question,
    required this.options,
    this.mySubmitted = false,
    this.mySelectedOption,
    this.correctOption,
    this.myIsCorrect,
    this.opponentSelectedOption,
    this.explanation = '',
  });

  factory BattleQuestionModel.fromJson(Map<String, dynamic> json) {
    return BattleQuestionModel(
      questionId: (json['questionId'] ?? '').toString(),
      questionNumber: (json['questionNumber'] as num?)?.toInt() ?? 1,
      moduleId: (json['moduleId'] ?? '').toString(),
      difficulty: (json['difficulty'] ?? 'medium').toString(),
      question: (json['question'] ?? '').toString(),
      options: (json['options'] is List)
          ? (json['options'] as List).map((e) => e.toString()).toList()
          : const [],
      mySubmitted: json['mySubmitted'] == true,
      mySelectedOption: (json['mySelectedOption'] as num?)?.toInt(),
      correctOption: (json['correctOption'] as num?)?.toInt(),
      myIsCorrect: json['myIsCorrect'] as bool?,
      opponentSelectedOption: (json['opponentSelectedOption'] as num?)?.toInt(),
      explanation: (json['explanation'] ?? '').toString(),
    );
  }

  BattleQuestionModel copyWith({bool? mySubmitted, int? mySelectedOption}) {
    return BattleQuestionModel(
      questionId: questionId,
      questionNumber: questionNumber,
      moduleId: moduleId,
      difficulty: difficulty,
      question: question,
      options: options,
      mySubmitted: mySubmitted ?? this.mySubmitted,
      mySelectedOption: mySelectedOption ?? this.mySelectedOption,
      correctOption: correctOption,
      myIsCorrect: myIsCorrect,
      opponentSelectedOption: opponentSelectedOption,
      explanation: explanation,
    );
  }
}

class TerminalRuleProgress {
  final String id;
  final String label;
  final bool passed;

  const TerminalRuleProgress({
    required this.id,
    required this.label,
    required this.passed,
  });

  factory TerminalRuleProgress.fromJson(Map<String, dynamic> json) {
    return TerminalRuleProgress(
      id: (json['id'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
      passed: json['passed'] == true,
    );
  }
}

class TerminalCommandEntry {
  final String command;
  final String output;
  final String cwd;
  final int exitCode;

  const TerminalCommandEntry({
    required this.command,
    required this.output,
    this.cwd = '/workspace',
    this.exitCode = 0,
  });

  factory TerminalCommandEntry.fromJson(Map<String, dynamic> json) {
    return TerminalCommandEntry(
      command: (json['command'] ?? '').toString(),
      output: (json['output'] ?? '').toString(),
      cwd: (json['cwd'] ?? '/workspace').toString(),
      exitCode: (json['exitCode'] as num?)?.toInt() ?? 0,
    );
  }
}

class TerminalChallengeInfo {
  final String id;
  final String title;
  final String category;
  final String difficulty;
  final String description;
  final List<String> instructions;
  final List<String> hints;
  final List<String> sampleSolution;

  const TerminalChallengeInfo({
    this.id = '',
    this.title = '',
    this.category = 'LINUX',
    this.difficulty = 'easy',
    this.description = '',
    this.instructions = const [],
    this.hints = const [],
    this.sampleSolution = const [],
  });

  factory TerminalChallengeInfo.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const TerminalChallengeInfo();
    return TerminalChallengeInfo(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      category: (json['category'] ?? 'LINUX').toString(),
      difficulty: (json['difficulty'] ?? 'easy').toString(),
      description: (json['description'] ?? '').toString(),
      instructions: (json['instructions'] is List)
          ? (json['instructions'] as List).map((e) => e.toString()).toList()
          : const [],
      hints: (json['hints'] is List)
          ? (json['hints'] as List).map((e) => e.toString()).toList()
          : const [],
      sampleSolution: (json['sampleSolution'] is List)
          ? (json['sampleSolution'] as List).map((e) => e.toString()).toList()
          : const [],
    );
  }
}

class TerminalSessionState {
  final String cwd;
  final List<TerminalCommandEntry> commandHistory;
  final List<TerminalRuleProgress> ruleProgress;
  final int completionPct;
  final int score;

  const TerminalSessionState({
    this.cwd = '/workspace',
    this.commandHistory = const [],
    this.ruleProgress = const [],
    this.completionPct = 0,
    this.score = 0,
  });

  factory TerminalSessionState.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const TerminalSessionState();
    return TerminalSessionState(
      cwd: (json['cwd'] ?? '/workspace').toString(),
      commandHistory: (json['commandHistory'] is List)
          ? (json['commandHistory'] as List)
                .whereType<Map>()
                .map(
                  (e) => TerminalCommandEntry.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
      ruleProgress: (json['ruleProgress'] is List)
          ? (json['ruleProgress'] as List)
                .whereType<Map>()
                .map(
                  (e) => TerminalRuleProgress.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
      completionPct: (json['completionPct'] as num?)?.toInt() ?? 0,
      score: (json['score'] as num?)?.toInt() ?? 0,
    );
  }

  TerminalSessionState copyWith({
    String? cwd,
    List<TerminalCommandEntry>? commandHistory,
    List<TerminalRuleProgress>? ruleProgress,
    int? completionPct,
    int? score,
  }) {
    return TerminalSessionState(
      cwd: cwd ?? this.cwd,
      commandHistory: commandHistory ?? this.commandHistory,
      ruleProgress: ruleProgress ?? this.ruleProgress,
      completionPct: completionPct ?? this.completionPct,
      score: score ?? this.score,
    );
  }
}

// =============================================================================
// Incident Response Battle (1v1 SRE 5-Stage Simulation) Models
// =============================================================================

class IncidentProbe {
  final String id;
  final String label;
  final String description;
  final String actionLabel;
  final String command;
  final String whyUseful;
  final String whatToLookFor;
  final String termExplanation;
  final String category;
  final int timeCostSec;

  const IncidentProbe({
    required this.id,
    required this.label,
    this.description = '',
    this.actionLabel = '',
    this.command = '',
    this.whyUseful = '',
    this.whatToLookFor = '',
    this.termExplanation = '',
    this.category = 'Telemetry',
    this.timeCostSec = 4,
  });

  factory IncidentProbe.fromJson(Map<String, dynamic> json) {
    final lbl = (json['label'] ?? '').toString();
    return IncidentProbe(
      id: (json['id'] ?? '').toString(),
      label: lbl,
      description: (json['description'] ?? json['whyUseful'] ?? '').toString(),
      actionLabel: (json['actionLabel'] ?? 'Inspect $lbl').toString(),
      command: (json['command'] ?? '').toString(),
      whyUseful: (json['whyUseful'] ?? '').toString(),
      whatToLookFor: (json['whatToLookFor'] ?? '').toString(),
      termExplanation: (json['termExplanation'] ?? '').toString(),
      category: (json['category'] ?? 'Telemetry').toString(),
      timeCostSec: (json['timeCostSec'] as num?)?.toInt() ?? 4,
    );
  }
}

class IncidentRootCauseOption {
  final String id;
  final String label;

  const IncidentRootCauseOption({required this.id, required this.label});

  factory IncidentRootCauseOption.fromJson(Map<String, dynamic> json) {
    return IncidentRootCauseOption(
      id: (json['id'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
    );
  }
}

class IncidentDiagnosisOptions {
  final List<String> components;
  final List<String> categories;
  final List<IncidentRootCauseOption> rootCauses;

  const IncidentDiagnosisOptions({
    this.components = const [],
    this.categories = const [],
    this.rootCauses = const [],
  });

  factory IncidentDiagnosisOptions.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const IncidentDiagnosisOptions();
    return IncidentDiagnosisOptions(
      components: (json['components'] is List)
          ? (json['components'] as List).map((e) => e.toString()).toList()
          : const [],
      categories: (json['categories'] is List)
          ? (json['categories'] as List).map((e) => e.toString()).toList()
          : const [],
      rootCauses: (json['rootCauses'] is List)
          ? (json['rootCauses'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentRootCauseOption.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
    );
  }
}

class IncidentConfigEditor {
  final String filename;
  final String language;
  final String instructions;
  final String initialContent;

  const IncidentConfigEditor({
    this.filename = 'config.yml',
    this.language = 'yaml',
    this.instructions = '',
    this.initialContent = '',
  });

  factory IncidentConfigEditor.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const IncidentConfigEditor();
    return IncidentConfigEditor(
      filename: (json['filename'] ?? 'config.yml').toString(),
      language: (json['language'] ?? 'yaml').toString(),
      instructions: (json['instructions'] ?? '').toString(),
      initialContent: (json['initialContent'] ?? '').toString(),
    );
  }
}

class IncidentRecoveryAction {
  final String id;
  final String label;
  final String description;

  const IncidentRecoveryAction({
    required this.id,
    required this.label,
    this.description = '',
  });

  factory IncidentRecoveryAction.fromJson(Map<String, dynamic> json) {
    return IncidentRecoveryAction(
      id: (json['id'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
      description: (json['description'] ?? '').toString(),
    );
  }
}

class IncidentVerificationCheck {
  final String id;
  final String label;
  final bool passed;

  const IncidentVerificationCheck({
    required this.id,
    required this.label,
    this.passed = false,
  });

  factory IncidentVerificationCheck.fromJson(Map<String, dynamic> json) {
    return IncidentVerificationCheck(
      id: (json['id'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
      passed: json['passed'] == true,
    );
  }
}

class IncidentLearnedSummary {
  final String cause;
  final String evidenceUsed;
  final String whyFixWorked;
  final String prevention;

  const IncidentLearnedSummary({
    this.cause = '',
    this.evidenceUsed = '',
    this.whyFixWorked = '',
    this.prevention = '',
  });

  factory IncidentLearnedSummary.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const IncidentLearnedSummary();
    return IncidentLearnedSummary(
      cause: (json['cause'] ?? '').toString(),
      evidenceUsed: (json['evidenceUsed'] ?? '').toString(),
      whyFixWorked: (json['whyFixWorked'] ?? '').toString(),
      prevention: (json['prevention'] ?? '').toString(),
    );
  }
}

class IncidentScenarioInfo {
  final String challengeId;
  final String incidentCode;
  final String title;
  final String category;
  final String severity;
  final String affectedService;
  final String description;
  final List<String> impact;
  final List<String> symptoms;
  final String objective;
  final List<IncidentProbe> investigationProbes;
  final IncidentDiagnosisOptions diagnosisOptions;
  final IncidentConfigEditor configEditor;
  final List<IncidentRecoveryAction> recoveryActions;
  final List<IncidentVerificationCheck> verificationChecks;
  final int maxScore;
  final String? rootCauseSummary;
  final List<String> correctProcedure;
  final IncidentLearnedSummary? whatYouLearned;

  const IncidentScenarioInfo({
    this.challengeId = '',
    this.incidentCode = 'INC',
    this.title = '',
    this.category = 'SRE',
    this.severity = 'SEV-1',
    this.affectedService = '',
    this.description = '',
    this.impact = const [],
    this.symptoms = const [],
    this.objective = '',
    this.investigationProbes = const [],
    this.diagnosisOptions = const IncidentDiagnosisOptions(),
    this.configEditor = const IncidentConfigEditor(),
    this.recoveryActions = const [],
    this.verificationChecks = const [],
    this.maxScore = 100,
    this.rootCauseSummary,
    this.correctProcedure = const [],
    this.whatYouLearned,
  });

  factory IncidentScenarioInfo.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const IncidentScenarioInfo();
    return IncidentScenarioInfo(
      challengeId: (json['challengeId'] ?? json['id'] ?? '').toString(),
      incidentCode: (json['incidentCode'] ?? 'INC').toString(),
      title: (json['title'] ?? '').toString(),
      category: (json['category'] ?? 'SRE').toString(),
      severity: (json['severity'] ?? 'SEV-1').toString(),
      affectedService: (json['affectedService'] ?? '').toString(),
      description: (json['description'] ?? json['summary'] ?? '').toString(),
      impact: (json['impact'] is List)
          ? (json['impact'] as List).map((e) => e.toString()).toList()
          : const [],
      symptoms: (json['symptoms'] is List)
          ? (json['symptoms'] as List).map((e) => e.toString()).toList()
          : const [],
      objective: (json['objective'] ?? '').toString(),
      investigationProbes: (json['investigationProbes'] is List)
          ? (json['investigationProbes'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentProbe.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : const [],
      diagnosisOptions: IncidentDiagnosisOptions.fromJson(
        json['diagnosisOptions'] is Map
            ? Map<String, dynamic>.from(json['diagnosisOptions'] as Map)
            : null,
      ),
      configEditor: IncidentConfigEditor.fromJson(
        json['configEditor'] is Map
            ? Map<String, dynamic>.from(json['configEditor'] as Map)
            : null,
      ),
      recoveryActions: (json['recoveryActions'] is List)
          ? (json['recoveryActions'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentRecoveryAction.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
      verificationChecks: (json['verificationChecks'] is List)
          ? (json['verificationChecks'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentVerificationCheck.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
      maxScore: (json['maxScore'] as num?)?.toInt() ?? 100,
      rootCauseSummary: json['rootCauseSummary']?.toString(),
      correctProcedure: (json['correctProcedure'] is List)
          ? (json['correctProcedure'] as List).map((e) => e.toString()).toList()
          : const [],
      whatYouLearned: json['whatYouLearned'] is Map
          ? IncidentLearnedSummary.fromJson(
              Map<String, dynamic>.from(json['whatYouLearned'] as Map),
            )
          : null,
    );
  }
}

class IncidentMetrics {
  final double cpuPct;
  final double memoryPct;
  final double requestRateRps;
  final double errorRatePct;
  final double availabilityPct;
  final double latencyMs;

  const IncidentMetrics({
    this.cpuPct = 0,
    this.memoryPct = 0,
    this.requestRateRps = 0,
    this.errorRatePct = 0,
    this.availabilityPct = 0,
    this.latencyMs = 0,
  });

  factory IncidentMetrics.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const IncidentMetrics();
    return IncidentMetrics(
      cpuPct: (json['cpuPct'] as num?)?.toDouble() ?? 0,
      memoryPct: (json['memoryPct'] as num?)?.toDouble() ?? 0,
      requestRateRps: (json['requestRateRps'] as num?)?.toDouble() ?? 0,
      errorRatePct: (json['errorRatePct'] as num?)?.toDouble() ?? 0,
      availabilityPct: (json['availabilityPct'] as num?)?.toDouble() ?? 0,
      latencyMs: (json['latencyMs'] as num?)?.toDouble() ?? 0,
    );
  }
}

class IncidentMetricsPoint {
  final String ts;
  final double cpuPct;
  final double memoryPct;
  final double errorRatePct;
  final double availabilityPct;
  final double latencyMs;

  const IncidentMetricsPoint({
    this.ts = '',
    this.cpuPct = 0,
    this.memoryPct = 0,
    this.errorRatePct = 0,
    this.availabilityPct = 0,
    this.latencyMs = 0,
  });

  factory IncidentMetricsPoint.fromJson(Map<String, dynamic> json) {
    return IncidentMetricsPoint(
      ts: (json['ts'] ?? '').toString(),
      cpuPct: (json['cpuPct'] as num?)?.toDouble() ?? 0,
      memoryPct: (json['memoryPct'] as num?)?.toDouble() ?? 0,
      errorRatePct: (json['errorRatePct'] as num?)?.toDouble() ?? 0,
      availabilityPct: (json['availabilityPct'] as num?)?.toDouble() ?? 0,
      latencyMs: (json['latencyMs'] as num?)?.toDouble() ?? 0,
    );
  }
}

class IncidentEvidenceItem {
  final String probeId;
  final String label;
  final String category;
  final bool isRelevant;
  final int timeCostSec;
  final String summary;
  final Map<String, dynamic> details;

  const IncidentEvidenceItem({
    required this.probeId,
    required this.label,
    this.category = '',
    this.isRelevant = true,
    this.timeCostSec = 4,
    this.summary = '',
    this.details = const {},
  });

  factory IncidentEvidenceItem.fromJson(Map<String, dynamic> json) {
    return IncidentEvidenceItem(
      probeId: (json['probeId'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
      category: (json['category'] ?? '').toString(),
      isRelevant: json['isRelevant'] != false,
      timeCostSec: (json['timeCostSec'] as num?)?.toInt() ?? 4,
      summary: (json['summary'] ?? '').toString(),
      details: json['details'] is Map
          ? Map<String, dynamic>.from(json['details'] as Map)
          : const {},
    );
  }
}

class IncidentLogEntry {
  final String ts;
  final String level;
  final String component;
  final String msg;

  const IncidentLogEntry({
    this.ts = '',
    this.level = 'INFO',
    this.component = '',
    this.msg = '',
  });

  factory IncidentLogEntry.fromJson(Map<String, dynamic> json) {
    return IncidentLogEntry(
      ts: (json['ts'] ?? '').toString(),
      level: (json['level'] ?? 'INFO').toString(),
      component: (json['component'] ?? '').toString(),
      msg: (json['msg'] ?? '').toString(),
    );
  }
}

class IncidentGuidance {
  final String objective;
  final String recommendedStep;
  final String tool;
  final String actionType; // probe | stage | done
  final String targetId;
  final String buttonLabel;
  final String whyUseful;
  final String whatToLookFor;
  final String nextAvailable;
  final String contextualTip;
  final String termExplanation;

  const IncidentGuidance({
    this.objective = '',
    this.recommendedStep = '',
    this.tool = '',
    this.actionType = '',
    this.targetId = '',
    this.buttonLabel = '',
    this.whyUseful = '',
    this.whatToLookFor = '',
    this.nextAvailable = '',
    this.contextualTip = '',
    this.termExplanation = '',
  });

  factory IncidentGuidance.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const IncidentGuidance();
    return IncidentGuidance(
      objective: (json['objective'] ?? '').toString(),
      recommendedStep: (json['recommendedStep'] ?? '').toString(),
      tool: (json['tool'] ?? '').toString(),
      actionType: (json['actionType'] ?? '').toString(),
      targetId: (json['targetId'] ?? '').toString(),
      buttonLabel: (json['buttonLabel'] ?? '').toString(),
      whyUseful: (json['whyUseful'] ?? '').toString(),
      whatToLookFor: (json['whatToLookFor'] ?? '').toString(),
      nextAvailable: (json['nextAvailable'] ?? '').toString(),
      contextualTip: (json['contextualTip'] ?? '').toString(),
      termExplanation: (json['termExplanation'] ?? '').toString(),
    );
  }
}

class IncidentChecklistItem {
  final String id;
  final String label;
  final bool completed;

  const IncidentChecklistItem({
    required this.id,
    required this.label,
    this.completed = false,
  });

  factory IncidentChecklistItem.fromJson(Map<String, dynamic> json) {
    return IncidentChecklistItem(
      id: (json['id'] ?? '').toString(),
      label: (json['label'] ?? '').toString(),
      completed: json['completed'] == true,
    );
  }
}

class IncidentSessionState {
  final String scenarioId;
  final String currentStage;
  final String serviceHealth;
  final IncidentMetrics metrics;
  final List<IncidentMetricsPoint> metricsHistory;
  final String statusText;
  final List<IncidentEvidenceItem> collectedEvidence;
  final int investigationTimePenaltySec;
  final bool diagnosisSubmitted;
  final int diagnosisAttempts;
  final String configText;
  final bool configFixed;
  final List<String> actionsApplied;
  final int actionsCount;
  final List<IncidentLogEntry> runtimeLogs;
  final List<IncidentVerificationCheck> verificationResults;
  final int completionPct;
  final int score;
  final bool recovered;
  final IncidentGuidance? guidance;
  final List<IncidentChecklistItem> checklist;

  const IncidentSessionState({
    this.scenarioId = '',
    this.currentStage = 'investigate',
    this.serviceHealth = 'critical',
    this.metrics = const IncidentMetrics(),
    this.metricsHistory = const [],
    this.statusText = 'Investigating',
    this.collectedEvidence = const [],
    this.investigationTimePenaltySec = 0,
    this.diagnosisSubmitted = false,
    this.diagnosisAttempts = 0,
    this.configText = '',
    this.configFixed = false,
    this.actionsApplied = const [],
    this.actionsCount = 0,
    this.runtimeLogs = const [],
    this.verificationResults = const [],
    this.completionPct = 0,
    this.score = 0,
    this.recovered = false,
    this.guidance,
    this.checklist = const [],
  });

  factory IncidentSessionState.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const IncidentSessionState();
    return IncidentSessionState(
      scenarioId: (json['scenarioId'] ?? '').toString(),
      currentStage: (json['currentStage'] ?? 'investigate').toString(),
      serviceHealth: (json['serviceHealth'] ?? 'critical').toString(),
      metrics: IncidentMetrics.fromJson(
        json['metrics'] is Map
            ? Map<String, dynamic>.from(json['metrics'] as Map)
            : null,
      ),
      metricsHistory: (json['metricsHistory'] is List)
          ? (json['metricsHistory'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentMetricsPoint.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
      statusText: (json['statusText'] ?? 'Investigating').toString(),
      collectedEvidence: (json['collectedEvidence'] is List)
          ? (json['collectedEvidence'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentEvidenceItem.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
      investigationTimePenaltySec:
          (json['investigationTimePenaltySec'] as num?)?.toInt() ?? 0,
      diagnosisSubmitted: json['diagnosisSubmitted'] == true,
      diagnosisAttempts: (json['diagnosisAttempts'] as num?)?.toInt() ?? 0,
      configText: (json['configText'] ?? '').toString(),
      configFixed: json['configFixed'] == true,
      actionsApplied: (json['actionsApplied'] is List)
          ? (json['actionsApplied'] as List).map((e) => e.toString()).toList()
          : const [],
      actionsCount: (json['actionsCount'] as num?)?.toInt() ?? 0,
      runtimeLogs: (json['runtimeLogs'] is List)
          ? (json['runtimeLogs'] as List)
                .whereType<Map>()
                .map(
                  (e) =>
                      IncidentLogEntry.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : const [],
      verificationResults: (json['verificationResults'] is List)
          ? (json['verificationResults'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentVerificationCheck.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
      completionPct: (json['completionPct'] as num?)?.toInt() ?? 0,
      score: (json['score'] as num?)?.toInt() ?? 0,
      recovered: json['recovered'] == true,
      guidance: json['guidance'] is Map
          ? IncidentGuidance.fromJson(
              Map<String, dynamic>.from(json['guidance'] as Map),
            )
          : null,
      checklist: (json['checklist'] is List)
          ? (json['checklist'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentChecklistItem.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
    );
  }

  /// Merges a partial REST patch returned by `/incident/*` endpoints into this session.
  IncidentSessionState applyPatch(Map<String, dynamic> inc) {
    return IncidentSessionState(
      scenarioId: scenarioId,
      currentStage: (inc['currentStage'] ?? currentStage).toString(),
      serviceHealth: (inc['serviceHealth'] ?? serviceHealth).toString(),
      metrics: inc['metrics'] is Map
          ? IncidentMetrics.fromJson(
              Map<String, dynamic>.from(inc['metrics'] as Map),
            )
          : metrics,
      metricsHistory: inc['metricsHistory'] is List
          ? (inc['metricsHistory'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentMetricsPoint.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : metricsHistory,
      statusText: (inc['statusText'] ?? statusText).toString(),
      collectedEvidence: inc['collectedEvidence'] is List
          ? (inc['collectedEvidence'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentEvidenceItem.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : collectedEvidence,
      investigationTimePenaltySec:
          (inc['investigationTimePenaltySec'] as num?)?.toInt() ??
          investigationTimePenaltySec,
      diagnosisSubmitted: inc['diagnosisSubmitted'] is bool
          ? inc['diagnosisSubmitted'] == true
          : diagnosisSubmitted,
      diagnosisAttempts:
          (inc['diagnosisAttempts'] as num?)?.toInt() ?? diagnosisAttempts,
      configText: inc['configText'] is String
          ? inc['configText'].toString()
          : configText,
      configFixed: inc['configFixed'] is bool
          ? inc['configFixed'] == true
          : configFixed,
      actionsApplied: inc['actionsApplied'] is List
          ? (inc['actionsApplied'] as List).map((e) => e.toString()).toList()
          : actionsApplied,
      actionsCount: (inc['actionsCount'] as num?)?.toInt() ?? actionsCount,
      runtimeLogs: inc['runtimeLogs'] is List
          ? (inc['runtimeLogs'] as List)
                .whereType<Map>()
                .map(
                  (e) =>
                      IncidentLogEntry.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList()
          : runtimeLogs,
      verificationResults: inc['verificationResults'] is List
          ? (inc['verificationResults'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentVerificationCheck.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : verificationResults,
      completionPct: (inc['completionPct'] as num?)?.toInt() ?? completionPct,
      score: (inc['score'] as num?)?.toInt() ?? score,
      recovered: inc['recovered'] is bool
          ? inc['recovered'] == true
          : recovered,
      guidance: inc['guidance'] is Map
          ? IncidentGuidance.fromJson(
              Map<String, dynamic>.from(inc['guidance'] as Map),
            )
          : guidance,
      checklist: inc['checklist'] is List
          ? (inc['checklist'] as List)
                .whereType<Map>()
                .map(
                  (e) => IncidentChecklistItem.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : checklist,
    );
  }
}

class BattleStateModel {
  final String id;
  final String battleMode;
  final String invitationStatus;
  final String battleStatus;
  final List<String> eligibleModules;
  final bool isGeneralDevOpsFallback;
  final int durationSeconds;
  final DateTime? startTime;
  final DateTime? deadline;
  final int remainingMs;
  final String role;
  final BattlePlayerInfo challenger;
  final BattlePlayerInfo opponent;
  final BattleParticipantState challengerState;
  final BattleParticipantState opponentState;
  final String? winnerId;
  final String? result;
  final DateTime? finalizedAt;
  final List<BattleQuestionModel> questions;
  final TerminalChallengeInfo? challenge;
  final TerminalSessionState? terminalSession;
  final IncidentScenarioInfo? incidentChallenge;
  final IncidentSessionState? incidentSession;
  final int? myLpBalance;

  const BattleStateModel({
    required this.id,
    required this.battleMode,
    required this.invitationStatus,
    required this.battleStatus,
    this.eligibleModules = const [],
    this.isGeneralDevOpsFallback = false,
    this.durationSeconds = 90,
    this.startTime,
    this.deadline,
    this.remainingMs = 0,
    this.role = 'challenger',
    required this.challenger,
    required this.opponent,
    this.challengerState = const BattleParticipantState(),
    this.opponentState = const BattleParticipantState(),
    this.winnerId,
    this.result,
    this.finalizedAt,
    this.questions = const [],
    this.challenge,
    this.terminalSession,
    this.incidentChallenge,
    this.incidentSession,
    this.myLpBalance,
  });

  BattleParticipantState get myState =>
      role == 'challenger' ? challengerState : opponentState;

  BattleParticipantState get oppState =>
      role == 'challenger' ? opponentState : challengerState;

  BattlePlayerInfo get mePlayer => role == 'challenger' ? challenger : opponent;

  BattlePlayerInfo get oppPlayer =>
      role == 'challenger' ? opponent : challenger;

  bool get isDraw => result == 'draw';

  bool get didWin =>
      !isDraw &&
      ((role == 'challenger' && result == 'challenger_win') ||
          (role == 'opponent' && result == 'opponent_win'));

  factory BattleStateModel.fromJson(Map<String, dynamic> json) {
    final mode = (json['battleMode'] ?? 'quick_battle').toString();
    final rawChallenge = json['challenge'] is Map
        ? Map<String, dynamic>.from(json['challenge'] as Map)
        : null;
    return BattleStateModel(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      battleMode: mode,
      invitationStatus: (json['invitationStatus'] ?? '').toString(),
      battleStatus: (json['battleStatus'] ?? '').toString(),
      eligibleModules: (json['eligibleModules'] is List)
          ? (json['eligibleModules'] as List).map((e) => e.toString()).toList()
          : const [],
      isGeneralDevOpsFallback: json['isGeneralDevOpsFallback'] == true,
      durationSeconds: (json['durationSeconds'] as num?)?.toInt() ?? 90,
      startTime: json['startTime'] != null
          ? DateTime.tryParse(json['startTime'].toString())
          : null,
      deadline: json['deadline'] != null
          ? DateTime.tryParse(json['deadline'].toString())
          : null,
      remainingMs: (json['remainingMs'] as num?)?.toInt() ?? 0,
      role: (json['role'] ?? 'challenger').toString(),
      challenger: BattlePlayerInfo.fromJson(
        json['challenger'] is Map
            ? Map<String, dynamic>.from(json['challenger'] as Map)
            : null,
      ),
      opponent: BattlePlayerInfo.fromJson(
        json['opponent'] is Map
            ? Map<String, dynamic>.from(json['opponent'] as Map)
            : null,
      ),
      challengerState: BattleParticipantState.fromJson(
        json['challengerState'] is Map
            ? Map<String, dynamic>.from(json['challengerState'] as Map)
            : null,
      ),
      opponentState: BattleParticipantState.fromJson(
        json['opponentState'] is Map
            ? Map<String, dynamic>.from(json['opponentState'] as Map)
            : null,
      ),
      winnerId: json['winnerId']?.toString(),
      result: json['result']?.toString(),
      finalizedAt: json['finalizedAt'] != null
          ? DateTime.tryParse(json['finalizedAt'].toString())
          : null,
      questions: (json['questions'] is List)
          ? (json['questions'] as List)
                .whereType<Map>()
                .map(
                  (e) => BattleQuestionModel.fromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .toList()
          : const [],
      challenge: mode != 'incident_response' && rawChallenge != null
          ? TerminalChallengeInfo.fromJson(rawChallenge)
          : null,
      terminalSession: json['terminalSession'] is Map
          ? TerminalSessionState.fromJson(
              Map<String, dynamic>.from(json['terminalSession'] as Map),
            )
          : null,
      incidentChallenge: mode == 'incident_response' && rawChallenge != null
          ? IncidentScenarioInfo.fromJson(rawChallenge)
          : null,
      incidentSession: json['incidentSession'] is Map
          ? IncidentSessionState.fromJson(
              Map<String, dynamic>.from(json['incidentSession'] as Map),
            )
          : null,
      myLpBalance: (json['myLpBalance'] as num?)?.toInt(),
    );
  }

  BattleStateModel copyWith({
    BattleParticipantState? challengerState,
    BattleParticipantState? opponentState,
    List<BattleQuestionModel>? questions,
    TerminalSessionState? terminalSession,
    IncidentSessionState? incidentSession,
    int? myLpBalance,
  }) {
    return BattleStateModel(
      id: id,
      battleMode: battleMode,
      invitationStatus: invitationStatus,
      battleStatus: battleStatus,
      eligibleModules: eligibleModules,
      isGeneralDevOpsFallback: isGeneralDevOpsFallback,
      durationSeconds: durationSeconds,
      startTime: startTime,
      deadline: deadline,
      remainingMs: remainingMs,
      role: role,
      challenger: challenger,
      opponent: opponent,
      challengerState: challengerState ?? this.challengerState,
      opponentState: opponentState ?? this.opponentState,
      winnerId: winnerId,
      result: result,
      finalizedAt: finalizedAt,
      questions: questions ?? this.questions,
      challenge: challenge,
      terminalSession: terminalSession ?? this.terminalSession,
      incidentChallenge: incidentChallenge,
      incidentSession: incidentSession ?? this.incidentSession,
      myLpBalance: myLpBalance ?? this.myLpBalance,
    );
  }
}

class ActiveBattleSummary {
  final String id;
  final String battleMode;
  final String battleStatus;
  final int remainingMs;
  final BattlePlayerInfo? opponent;

  const ActiveBattleSummary({
    required this.id,
    required this.battleMode,
    required this.battleStatus,
    this.remainingMs = 0,
    this.opponent,
  });

  factory ActiveBattleSummary.fromJson(Map<String, dynamic> json) {
    return ActiveBattleSummary(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      battleMode: (json['battleMode'] ?? 'quick_battle').toString(),
      battleStatus: (json['battleStatus'] ?? 'active').toString(),
      remainingMs: (json['remainingMs'] as num?)?.toInt() ?? 0,
      opponent: json['opponent'] is Map
          ? BattlePlayerInfo.fromJson(
              Map<String, dynamic>.from(json['opponent'] as Map),
            )
          : null,
    );
  }
}

class BattleHistoryItem {
  final String id;
  final String battleMode;
  final String battleStatus;
  final String myOutcome; // win, loss, draw
  final BattlePlayerInfo? opponent;
  final int myScore;
  final int oppScore;
  final int maxScore;
  final String? challengeTitle;
  final String? challengeCategory;
  final int myTimeTakenMs;
  final int myRatingDelta;
  final int myLpAwarded;
  final DateTime? finalizedAt;
  final DateTime? createdAt;

  const BattleHistoryItem({
    required this.id,
    required this.battleMode,
    this.battleStatus = 'completed',
    required this.myOutcome,
    this.opponent,
    this.myScore = 0,
    this.oppScore = 0,
    this.maxScore = 10,
    this.challengeTitle,
    this.challengeCategory,
    this.myTimeTakenMs = 0,
    this.myRatingDelta = 0,
    this.myLpAwarded = 0,
    this.finalizedAt,
    this.createdAt,
  });

  int get myXpAwarded => myLpAwarded;

  factory BattleHistoryItem.fromJson(Map<String, dynamic> json) {
    final mode = (json['battleMode'] ?? 'quick_battle').toString();
    final isPointHundred =
        mode == 'terminal_battle' || mode == 'incident_response';
    return BattleHistoryItem(
      id: (json['id'] ?? json['_id'] ?? '').toString(),
      battleMode: mode,
      battleStatus: (json['battleStatus'] ?? 'completed').toString(),
      myOutcome: (json['outcome'] ?? json['myOutcome'] ?? 'draw').toString(),
      opponent: json['opponent'] is Map
          ? BattlePlayerInfo.fromJson(
              Map<String, dynamic>.from(json['opponent'] as Map),
            )
          : null,
      myScore: (json['myScore'] as num?)?.toInt() ?? 0,
      oppScore:
          (json['opponentScore'] ?? json['oppScore'] as num?)?.toInt() ?? 0,
      maxScore:
          (json['maxScore'] as num?)?.toInt() ?? (isPointHundred ? 100 : 10),
      challengeTitle: json['challengeTitle']?.toString(),
      challengeCategory: json['challengeCategory']?.toString(),
      myTimeTakenMs: (json['myTimeTakenMs'] as num?)?.toInt() ?? 0,
      myRatingDelta:
          (json['ratingDelta'] ?? json['myRatingDelta'] as num?)?.toInt() ?? 0,
      myLpAwarded:
          (json['lpAwarded'] ??
                  json['xpAwarded'] ??
                  json['myXpAwarded'] as num?)
              ?.toInt() ??
          0,
      finalizedAt: json['finalizedAt'] != null
          ? DateTime.tryParse(json['finalizedAt'].toString())
          : null,
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }
}
