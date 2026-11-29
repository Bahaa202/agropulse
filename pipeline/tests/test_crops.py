from crops import rank_crops, trap


def test_trap_shape():
    assert trap(5, 0, 2, 8, 10) == 1.0
    assert trap(1, 0, 2, 8, 10) == 0.5
    assert trap(11, 0, 2, 8, 10) == 0.0
    assert trap(None, 0, 2, 8, 10) is None


def test_ranking_prefers_matching_crop():
    sandy_hot = {"ph": 8.0, "clay_pct": 5, "sand_pct": 80,
                 "temp_mean_c": 30, "temp_max_mean_c": 40}
    ranked = rank_crops(sandy_hot)
    names = [r["crop"] for r in ranked]
    assert names[0] == "date palm"
    assert ranked[names.index("potato")]["class"] == "Unsuitable"


def test_missing_inputs_are_skipped():
    ranked = rank_crops({"temp_mean_c": 20})
    assert ranked and all(0 <= r["score"] <= 100 for r in ranked)
