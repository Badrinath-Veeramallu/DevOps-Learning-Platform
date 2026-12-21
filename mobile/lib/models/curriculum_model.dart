/// Data models representing the DevOps Learning Platform Curriculum.
///
/// Exactly mirrors the schema of Web's `gitCurriculum.js` to ensure 100% data fidelity.
library;

class CurriculumLink {
  final String url;
  final String text;

  const CurriculumLink({required this.url, required this.text});

  factory CurriculumLink.fromJson(Map<String, dynamic> json) {
    return CurriculumLink(
      url: (json['url'] ?? '').toString(),
      text: (json['text'] ?? '').toString(),
    );
  }

  Map<String, dynamic> toJson() => {'url': url, 'text': text};
}

class CurriculumSnippet {
  final String code;
  final String language;

  const CurriculumSnippet({required this.code, required this.language});

  factory CurriculumSnippet.fromJson(Map<String, dynamic> json) {
    return CurriculumSnippet(
      code: (json['code'] ?? '').toString(),
      language: (json['language'] ?? 'bash').toString(),
    );
  }

  Map<String, dynamic> toJson() => {'code': code, 'language': language};
}

class CurriculumTable {
  final List<String> headers;
  final List<List<String>> rows;

  const CurriculumTable({required this.headers, required this.rows});

  factory CurriculumTable.fromJson(Map<String, dynamic> json) {
    List<String> parseList(dynamic list) {
      if (list is List) {
        return list.map((e) => e.toString()).toList();
      }
      return const [];
    }

    final rawHeaders = parseList(json['headers']);
    final rawRows = <List<String>>[];
    if (json['rows'] is List) {
      for (final row in json['rows']) {
        rawRows.add(parseList(row));
      }
    }

    return CurriculumTable(headers: rawHeaders, rows: rawRows);
  }

  Map<String, dynamic> toJson() => {'headers': headers, 'rows': rows};
}

class CurriculumModuleCompletion {
  final String title;
  final List<String> paragraphs;

  const CurriculumModuleCompletion({
    required this.title,
    required this.paragraphs,
  });

  factory CurriculumModuleCompletion.fromJson(Map<String, dynamic> json) {
    final title = (json['title'] ?? '').toString();
    final paragraphs = (json['paragraphs'] as List? ?? [])
        .map((e) => e.toString())
        .toList();
    return CurriculumModuleCompletion(title: title, paragraphs: paragraphs);
  }

  Map<String, dynamic> toJson() => {'title': title, 'paragraphs': paragraphs};
}

class CurriculumBlock {
  final String type;
  final String? text;
  final List<String>? items;
  final List<String>? headers;
  final List<List<String>>? rows;
  final String? language;
  final String? code;

  const CurriculumBlock({
    required this.type,
    this.text,
    this.items,
    this.headers,
    this.rows,
    this.language,
    this.code,
  });

  factory CurriculumBlock.fromJson(Map<String, dynamic> json) {
    List<String>? parseNullableStringList(dynamic list) {
      if (list is List) {
        return list.map((e) => e.toString()).toList();
      }
      return null;
    }

    List<List<String>>? parseRows(dynamic list) {
      if (list is List) {
        return list
            .map(
              (row) => row is List
                  ? row.map((cell) => cell.toString()).toList()
                  : const <String>[],
            )
            .toList();
      }
      return null;
    }

    return CurriculumBlock(
      type: (json['type'] ?? 'paragraph').toString(),
      text: json['text']?.toString(),
      items: parseNullableStringList(json['items']),
      headers: parseNullableStringList(json['headers']),
      rows: parseRows(json['rows']),
      language: json['language']?.toString(),
      code: json['code']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
    'type': type,
    if (text != null) 'text': text,
    if (items != null) 'items': items,
    if (headers != null) 'headers': headers,
    if (rows != null) 'rows': rows,
    if (language != null) 'language': language,
    if (code != null) 'code': code,
  };
}

class CurriculumSection {
  final int number;
  final String? subtopicId;
  final String title;
  final String? animationId;
  final List<String> paragraphs;
  final CurriculumLink? link;
  final List<String>? afterLinkParagraphs;
  final CurriculumSnippet? codeSnippet;
  final List<String>? postSnippetParagraphs;
  final CurriculumSnippet? secondSnippet;
  final List<String>? middleParagraphs;
  final CurriculumTable? table;
  final CurriculumSnippet? thirdSnippet;
  final List<String>? afterThirdParagraphs;
  final CurriculumSnippet? fourthSnippet;
  final List<String>? listItems;
  final List<String>? closingParagraphs;
  final List<CurriculumBlock>? blocks;

  const CurriculumSection({
    required this.number,
    this.subtopicId,
    required this.title,
    this.animationId,
    required this.paragraphs,
    this.link,
    this.afterLinkParagraphs,
    this.codeSnippet,
    this.postSnippetParagraphs,
    this.secondSnippet,
    this.middleParagraphs,
    this.table,
    this.thirdSnippet,
    this.afterThirdParagraphs,
    this.fourthSnippet,
    this.listItems,
    this.closingParagraphs,
    this.blocks,
  });

  factory CurriculumSection.fromJson(Map<String, dynamic> json) {
    List<String> parseStringList(dynamic list) {
      if (list is List) {
        return list.map((e) => e.toString()).toList();
      }
      return const [];
    }

    return CurriculumSection(
      number: (json['number'] as num?)?.toInt() ?? 0,
      subtopicId: json['subtopicId']?.toString(),
      title: (json['title'] ?? '').toString(),
      animationId: json['animationId']?.toString(),
      paragraphs: parseStringList(json['paragraphs']),
      link: json['link'] != null
          ? CurriculumLink.fromJson(json['link'] as Map<String, dynamic>)
          : null,
      afterLinkParagraphs: json['afterLinkParagraphs'] != null
          ? parseStringList(json['afterLinkParagraphs'])
          : null,
      codeSnippet: json['codeSnippet'] != null
          ? CurriculumSnippet.fromJson(
              json['codeSnippet'] as Map<String, dynamic>,
            )
          : null,
      postSnippetParagraphs: json['postSnippetParagraphs'] != null
          ? parseStringList(json['postSnippetParagraphs'])
          : null,
      secondSnippet: json['secondSnippet'] != null
          ? CurriculumSnippet.fromJson(
              json['secondSnippet'] as Map<String, dynamic>,
            )
          : null,
      middleParagraphs: json['middleParagraphs'] != null
          ? parseStringList(json['middleParagraphs'])
          : null,
      table: json['table'] != null
          ? CurriculumTable.fromJson(json['table'] as Map<String, dynamic>)
          : null,
      thirdSnippet: json['thirdSnippet'] != null
          ? CurriculumSnippet.fromJson(
              json['thirdSnippet'] as Map<String, dynamic>,
            )
          : null,
      afterThirdParagraphs: json['afterThirdParagraphs'] != null
          ? parseStringList(json['afterThirdParagraphs'])
          : null,
      fourthSnippet: json['fourthSnippet'] != null
          ? CurriculumSnippet.fromJson(
              json['fourthSnippet'] as Map<String, dynamic>,
            )
          : null,
      listItems: json['listItems'] != null
          ? parseStringList(json['listItems'])
          : null,
      closingParagraphs: json['closingParagraphs'] != null
          ? parseStringList(json['closingParagraphs'])
          : null,
      blocks: json['blocks'] is List
          ? (json['blocks'] as List)
                .map((b) => CurriculumBlock.fromJson(b as Map<String, dynamic>))
                .toList()
          : null,
    );
  }

  Map<String, dynamic> toJson() => {
    'number': number,
    if (subtopicId != null) 'subtopicId': subtopicId,
    'title': title,
    if (animationId != null) 'animationId': animationId,
    'paragraphs': paragraphs,
    if (link != null) 'link': link!.toJson(),
    if (afterLinkParagraphs != null) 'afterLinkParagraphs': afterLinkParagraphs,
    if (codeSnippet != null) 'codeSnippet': codeSnippet!.toJson(),
    if (postSnippetParagraphs != null)
      'postSnippetParagraphs': postSnippetParagraphs,
    if (secondSnippet != null) 'secondSnippet': secondSnippet!.toJson(),
    if (middleParagraphs != null) 'middleParagraphs': middleParagraphs,
    if (table != null) 'table': table!.toJson(),
    if (thirdSnippet != null) 'thirdSnippet': thirdSnippet!.toJson(),
    if (afterThirdParagraphs != null)
      'afterThirdParagraphs': afterThirdParagraphs,
    if (fourthSnippet != null) 'fourthSnippet': fourthSnippet!.toJson(),
    if (listItems != null) 'listItems': listItems,
    if (closingParagraphs != null) 'closingParagraphs': closingParagraphs,
    if (blocks != null) 'blocks': blocks!.map((b) => b.toJson()).toList(),
  };
}

class CurriculumModule {
  final String id;
  final int order;
  final String number;
  final String title;
  final String shortTitle;
  final String summary;
  final int estimatedMinutes;
  final List<String> objectives;
  final List<CurriculumSection> sections;
  final CurriculumModuleCompletion? moduleCompletion;

  const CurriculumModule({
    required this.id,
    required this.order,
    required this.number,
    required this.title,
    required this.shortTitle,
    required this.summary,
    required this.estimatedMinutes,
    required this.objectives,
    required this.sections,
    this.moduleCompletion,
  });

  factory CurriculumModule.fromJson(Map<String, dynamic> json) {
    return CurriculumModule(
      id: (json['id'] ?? '').toString(),
      order: (json['order'] as num?)?.toInt() ?? 0,
      number: (json['number'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      shortTitle: (json['shortTitle'] ?? '').toString(),
      summary: (json['summary'] ?? '').toString(),
      estimatedMinutes: (json['estimatedMinutes'] as num?)?.toInt() ?? 0,
      objectives: (json['objectives'] as List? ?? [])
          .map((e) => e.toString())
          .toList(),
      sections: (json['sections'] as List? ?? [])
          .map((s) => CurriculumSection.fromJson(s as Map<String, dynamic>))
          .toList(),
      moduleCompletion: json['moduleCompletion'] != null
          ? CurriculumModuleCompletion.fromJson(
              json['moduleCompletion'] as Map<String, dynamic>,
            )
          : null,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'order': order,
    'number': number,
    'title': title,
    'shortTitle': shortTitle,
    'summary': summary,
    'estimatedMinutes': estimatedMinutes,
    'objectives': objectives,
    'sections': sections.map((s) => s.toJson()).toList(),
    if (moduleCompletion != null)
      'moduleCompletion': moduleCompletion!.toJson(),
  };
}
