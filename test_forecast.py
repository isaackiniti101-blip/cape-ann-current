import unittest
import forecast as f

class Products(unittest.TestCase):
    def test_time(self):
        self.assertEqual(f.stamp('20261225T090000Z'), f.stamp('2026-12-25 09:00'))

    def test_rejects_partial_frames(self):
        d=dict(cycle=0,x=-71,y=42,w=1,h=1,frames=[[i*10800,[5,6]] for i in range(1,25)])
        self.assertIs(f.validate(d),d)
        d['frames'].pop(10)
        with self.assertRaises(AssertionError):
            f.validate(d)
